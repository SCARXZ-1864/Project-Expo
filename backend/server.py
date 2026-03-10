import os
import base64
import re
import cv2
import numpy as np
from io import BytesIO
from PIL import Image, ImageOps
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from paddleocr import PaddleOCR

app = Flask(__name__)
CORS(app)

# ==========================================
# INITIALIZE PADDLE OCR
# ==========================================
print("Loading PaddleOCR ML Model...")
ocr = PaddleOCR(use_angle_cls=True, lang='en', enable_mkldnn=False)

# ==========================================
# DATABASE CONFIGURATION
# ==========================================
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///projectexpo.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# ==========================================
# DATABASE MODELS
# ==========================================
class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    age = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    scans = db.relationship('ScanHistory', backref='user', lazy=True)

class ScanHistory(db.Model):
    __tablename__ = 'scan_history'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    report_text = db.Column(db.Text, nullable=False)
    scan_date = db.Column(db.DateTime, default=datetime.utcnow)

# ==========================================
# NLP / REGEX PARSER ENGINE
# ==========================================
def parse_medical_report(ocr_text):
    data = {
        "Patient Name": "Unknown",
        "Age/Sex": "Unknown",
        "Referred By": "Unknown",
        "Detected Tests": []
    }

    name_match = re.search(r'(Mr\.|Mrs\.|Ms\.)\s*([A-Za-z\s]+)', ocr_text, re.IGNORECASE)
    if name_match:
        data["Patient Name"] = f"{name_match.group(1).title()} {name_match.group(2).strip()}"

    age_match = re.search(r'Age\s*/\s*Sex\s*[:;]\s*([0-9A-Za-z/\s]+)', ocr_text, re.IGNORECASE)
    if age_match:
        data["Age/Sex"] = age_match.group(1).strip()

    doc_match = re.search(r'(?:Reterred|Referred|Ref)\s*by\s*[:;]\s*(Dr\.\s*[A-Za-z\s]+)', ocr_text, re.IGNORECASE)
    if doc_match:
        data["Referred By"] = doc_match.group(1).strip()

    common_tests = [
        "HEMOGLOBIN", "LEUKOCYTE", "NEUTROPHILS", 
        "LYMPHOCYTE", "MONOCYTES", "BASOPHILS", "PLATELET", "RBC COUNT",
        "HEMATOCRIT", "MEAN CORPUSCULAR"
    ]
    
    for test in common_tests:
        if re.search(test, ocr_text, re.IGNORECASE):
            data["Detected Tests"].append(test)

    formatted_report = (
        f"👤 Patient: {data['Patient Name']}\n"
        f"📊 Age/Sex: {data['Age/Sex']}\n"
        f"🩺 Doctor: {data['Referred By']}\n"
        f"---------------------------\n"
        f"🧪 TESTS DETECTED:\n"
    )
    
    if data["Detected Tests"]:
        formatted_report += "• " + "\n• ".join(data["Detected Tests"])
    else:
        formatted_report += "No standard CBC tests recognized."
        
    return formatted_report

# ==========================================
# API ENDPOINTS
# ==========================================

@app.route('/init_db', methods=['GET'])
def init_db():
    with app.app_context():
        db.create_all()
        if not User.query.first():
            default_user = User(name="Digbijay", age=20)
            db.session.add(default_user)
            db.session.commit()
    return jsonify({"success": True, "message": "Database initialized & Default user created!"})

@app.route('/profile/<int:user_id>', methods=['GET'])
def get_profile(user_id):
    user = User.query.get(user_id)
    if not user:
        return jsonify({"success": False, "error": "User not found"}), 404
    
    past_scans = ScanHistory.query.filter_by(user_id=user_id).order_by(ScanHistory.scan_date.desc()).all()
    
    scan_list = []
    for scan in past_scans:
        scan_list.append({
            "id": scan.id,
            "date": scan.scan_date.strftime("%Y-%m-%d %H:%M"),
            "preview": scan.report_text[:120] + "..." 
        })

    return jsonify({
        "success": True,
        "profile": {
            "name": user.name,
            "age": user.age,
            "total_scans": len(past_scans)
        },
        "history": scan_list
    })

@app.route('/analyze', methods=['POST'])
def analyze_image():
    data = request.json
    if 'image' not in data:
        return jsonify({'success': False, 'error': 'No image data provided'})

    try:
        image_data = data['image']
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        image_bytes = base64.b64decode(image_data)

        # 1. Use PIL to load the image
        pil_image = Image.open(BytesIO(image_bytes))
        pil_image = ImageOps.exif_transpose(pil_image)
        
        # 🚀 THE BRUTE-FORCE FIX: If the image is wider than it is tall, force it to Portrait!
        if pil_image.width > pil_image.height:
            pil_image = pil_image.rotate(-90, expand=True)
            
        # Convert to OpenCV format
        img = cv2.cvtColor(np.array(pil_image), cv2.COLOR_RGB2BGR)

        # Apply Speed Boost Resize (900px)
        max_dim = 900
        height, width = img.shape[:2]
        if max(height, width) > max_dim:
            scale = max_dim / max(height, width)
            img = cv2.resize(img, (int(width * scale), int(height * scale)))

        # 🚨 THE ULTIMATE DEBUGGER: Save exactly what the AI sees!
        cv2.imwrite('debug_vision.jpg', img)

        # Run Paddle ML Model
        result = ocr.ocr(img)

        raw_extracted_text = ""
        if result and result[0]:
            for line in result[0]:
                raw_extracted_text += line[1][0] + "\n"
        
        # Print the RAW AI Output
        print("\n" + "="*40)
        print("RAW OCR TEXT EXTRACTED BY PADDLE:")
        print("-" * 40)
        print(raw_extracted_text)
        print("="*40 + "\n")

        cleaned_report = parse_medical_report(raw_extracted_text)

        new_scan = ScanHistory(user_id=1, report_text=cleaned_report)
        db.session.add(new_scan)
        db.session.commit()

        return jsonify({'success': True, 'text': cleaned_report})

    except Exception as e:
        print(f"Error: {e}")
        return jsonify({'success': False, 'error': str(e)})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)