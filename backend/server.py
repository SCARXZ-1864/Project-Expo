import os
import base64
from io import BytesIO
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import pytesseract
from PIL import Image

app = Flask(__name__)
CORS(app)

# ==========================================
# DATABASE CONFIGURATION
# ==========================================
# Using SQLite for instant local testing!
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
# API ENDPOINTS
# ==========================================

# 1. Initialize Database & Create Dummy User (Run this once)
@app.route('/init_db', methods=['GET'])
def init_db():
    with app.app_context():
        db.create_all()
        # Create a default user for testing if none exists
        if not User.query.first():
            default_user = User(name="Digbijay", age=20)
            db.session.add(default_user)
            db.session.commit()
    return jsonify({"success": True, "message": "Database initialized & Default user created!"})

# 2. Get User Profile & Progress Tracker
@app.route('/profile/<int:user_id>', methods=['GET'])
def get_profile(user_id):
    user = User.query.get(user_id)
    if not user:
        return jsonify({"success": False, "error": "User not found"}), 404
    
    # Get all past scans for this user
    past_scans = ScanHistory.query.filter_by(user_id=user_id).order_by(ScanHistory.scan_date.desc()).all()
    
    scan_list = []
    for scan in past_scans:
        scan_list.append({
            "id": scan.id,
            "date": scan.scan_date.strftime("%Y-%m-%d %H:%M"),
            "preview": scan.report_text[:100] + "..." # Just send a snippet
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

# 3. Analyze Image & Save to Database
@app.route('/analyze', methods=['POST'])
def analyze_image():
    data = request.json
    if 'image' not in data:
        return jsonify({'success': False, 'error': 'No image data provided'})

    try:
        # Extract base64 image
        image_data = data['image']
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        image_bytes = base64.b64decode(image_data)
        image = Image.open(BytesIO(image_bytes))

        # Run Tesseract OCR
        extracted_text = pytesseract.image_to_string(image)

        # SAVE TO POSTGRESQL (Hardcoded to User 1 for prototyping)
        new_scan = ScanHistory(user_id=1, report_text=extracted_text)
        db.session.add(new_scan)
        db.session.commit()

        return jsonify({'success': True, 'text': extracted_text})

    except Exception as e:
        print(f"Error: {e}")
        return jsonify({'success': False, 'error': str(e)})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)  