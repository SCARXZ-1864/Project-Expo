import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image, ScrollView, ActivityIndicator, Alert, SafeAreaView, StatusBar } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons'; // Modern icon set
import axios from 'axios';

export default function ProjectExpo() {
  const [image, setImage] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // Remember to use your specific Laptop IP here
  const BACKEND_URL = "http://YOUR_LOCAL_IP:8000/process-report"; 

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission Denied", "We need access to your gallery to scan reports.");
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
      base64: true,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
      sendToOCR(result.assets[0].base64);
    }
  };

  const sendToOCR = async (base64: string | null | undefined) => {
    if (!base64) return;
    setLoading(true);
    setOcrResult("");

    try {
      const response = await axios.post(BACKEND_URL, { image: base64 });
      setOcrResult(response.data.extracted_text || "No text detected.");
    } catch (error) {
      setOcrResult("Connection Error: Is the backend server running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MedScan AI</Text>
        <Ionicons name="medical" size={28} color="#0ea5e9" />
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Upload Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>New Scan</Text>
          <Text style={styles.cardSubtitle}>Upload a lab report for instant AI analysis.</Text>
          
          <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
            <Ionicons name="cloud-upload" size={24} color="#fff" />
            <Text style={styles.buttonText}>Choose Document</Text>
          </TouchableOpacity>
        </View>

        {/* Image Preview Area */}
        {image ? (
          <View style={styles.previewContainer}>
            <Image source={{ uri: image }} style={styles.previewImage} />
            <TouchableOpacity style={styles.removeImage} onPress={() => setImage(null)}>
              <Ionicons name="close-circle" size={30} color="#ef4444" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.placeholderCard}>
            <Ionicons name="document-text-outline" size={60} color="#cbd5e1" />
            <Text style={styles.placeholderText}>No document selected</Text>
          </View>
        )}

        {/* Analysis Card */}
        <View style={[styles.card, styles.resultCard]}>
          <View style={styles.row}>
            <Ionicons name="analytics" size={20} color="#0ea5e9" />
            <Text style={styles.cardTitleInline}>Results</Text>
          </View>
          
          {loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color="#0ea5e9" />
              <Text style={styles.loadingText}>Analyzing Report...</Text>
            </View>
          ) : (
            <Text style={styles.resultText}>
              {ocrResult || "Extracted text will appear here after scanning."}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 25, 
    paddingVertical: 20, 
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  container: { padding: 20 },
  card: { 
    backgroundColor: '#fff', 
    borderRadius: 20, 
    padding: 20, 
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 5 },
  cardSubtitle: { fontSize: 14, color: '#64748b', marginBottom: 20 },
  uploadButton: { 
    backgroundColor: '#0ea5e9', 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    padding: 16, 
    borderRadius: 14,
    gap: 10
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  previewContainer: { position: 'relative', marginBottom: 20 },
  previewImage: { width: '100%', height: 250, borderRadius: 20, resizeMode: 'cover' },
  removeImage: { position: 'absolute', top: 10, right: 10 },
  placeholderCard: { 
    height: 150, 
    borderWidth: 2, 
    borderColor: '#e2e8f0', 
    borderStyle: 'dashed', 
    borderRadius: 20, 
    justifyContent: 'center', 
    alignItems: 'center',
    marginBottom: 20 
  },
  placeholderText: { color: '#94a3b8', marginTop: 10, fontWeight: '500' },
  resultCard: { minHeight: 200 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  cardTitleInline: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  resultText: { fontSize: 15, color: '#334155', lineHeight: 24 },
  loaderContainer: { alignItems: 'center', marginTop: 30 },
  loadingText: { marginTop: 15, color: '#0ea5e9', fontWeight: '600' }
});