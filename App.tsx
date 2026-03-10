import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, Text, View, TouchableOpacity, Image, 
  ActivityIndicator, SafeAreaView, StatusBar, ScrollView, Alert 
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';

export default function App() {
  const [currentTab, setCurrentTab] = useState<'scanner' | 'profile'>('scanner');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [reportText, setReportText] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<any>(null);

  // ⚠️ UPDATE THIS LINE WITH YOUR NEW HOTSPOT IPV4 ADDRESS ⚠️
  const API_BASE_URL = 'http://10.10.21.29:5000'; 

  // ==========================================
  // PROFILE & TRACKER LOGIC
  // ==========================================
  const fetchProfile = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/profile/1`);
      const data = await response.json();
      if (data.success) {
        setProfileData(data);
      } else {
        Alert.alert("Error", "Could not load profile.");
      }
    } catch (error) {
      Alert.alert("Connection Error", "Is the Python server running?");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentTab === 'profile') {
      fetchProfile();
    }
  }, [currentTab]);


  // ==========================================
  // SCANNER LOGIC
  // ==========================================
  const handleScan = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permission Denied", "Camera access is required.");
      return;
    }
    let result = await ImagePicker.launchCameraAsync({
      allowsEditing: true, base64: true, quality: 0.8,
    });
    if (!result.canceled && result.assets) {
      setImage(result.assets[0].uri);
      if (result.assets[0].base64) uploadImage(result.assets[0].base64);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permission Denied", "Gallery access is required.");
      return;
    }
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, base64: true, quality: 0.8,
    });
    if (!result.canceled && result.assets) {
      setImage(result.assets[0].uri);
      if (result.assets[0].base64) uploadImage(result.assets[0].base64);
    }
  };

  const uploadImage = async (base64Image: string) => {
    setLoading(true);
    setReportText(null);
    try {
      const response = await fetch(`${API_BASE_URL}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image }),
      });
      const data = await response.json();
      if (data.success) {
        setReportText(data.text);
        Alert.alert("Success", "Report saved to your profile!");
      }
      else Alert.alert("OCR Failed", data.error || "Could not read text.");
    } catch (error) {
      Alert.alert("Connection Error", "Check Python Server Terminal!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1C1E22', '#0A0A0C']} style={styles.gradient}>
        <SafeAreaView style={{ flex: 1 }}>
          <StatusBar barStyle="light-content" />
          
          {/* TOP NAVIGATION TABS */}
          <View style={styles.navBar}>
            <TouchableOpacity 
              style={[styles.navBtn, currentTab === 'scanner' && styles.navBtnActive]}
              onPress={() => setCurrentTab('scanner')}
            >
              <Text style={[styles.navText, currentTab === 'scanner' && styles.navTextActive]}>Scanner</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.navBtn, currentTab === 'profile' && styles.navBtnActive]}
              onPress={() => setCurrentTab('profile')}
            >
              <Text style={[styles.navText, currentTab === 'profile' && styles.navTextActive]}>Profile</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContainer}>
            
            <View style={styles.header}>
              <Text style={styles.title}>Project Expo</Text>
              <Text style={styles.subtitle}>
                {currentTab === 'scanner' ? 'OFFLINE OCR SCANNER' : 'PATIENT DASHBOARD'}
              </Text>
            </View>

            {/* ========================================== */}
            {/* SCANNER VIEW */}
            {/* ========================================== */}
            {currentTab === 'scanner' && (
              <>
                <View style={styles.glassCard}>
                    <View style={styles.previewContainer}>
                      {image ? (
                        <Image source={{ uri: image }} style={styles.previewImage} />
                      ) : (
                        <View style={styles.placeholderBox}>
                          <Text style={styles.placeholderText}>No Document Selected</Text>
                        </View>
                      )}
                    </View>

                    <TouchableOpacity style={styles.scanBtn} onPress={handleScan}>
                      <Text style={styles.scanBtnText}>Scan Document  »</Text>
                    </TouchableOpacity>

                    <View style={styles.dividerContainer}>
                      <View style={styles.line} /><Text style={styles.orText}>OR</Text><View style={styles.line} />
                    </View>

                    <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
                      <Text style={styles.uploadBtnText}>Choose from Gallery</Text>
                    </TouchableOpacity>
                </View>

                {loading && (
                  <View style={styles.loaderContainer}>
                    <ActivityIndicator size="large" color="#FF6600" />
                    <Text style={styles.loaderText}>Processing...</Text>
                  </View>
                )}

                {reportText && (
                  <View style={[styles.glassCard, { marginTop: 20 }]}>
                      <View style={styles.resultHeaderRow}>
                        <View style={styles.iconPlaceholder} />
                        <Text style={styles.resultHeader}>Extracted Data</Text>
                      </View>
                      <View style={styles.resultDivider} />
                      <Text style={styles.resultText}>{reportText}</Text>
                  </View>
                )}
              </>
            )}

            {/* ========================================== */}
            {/* PROFILE & TRACKER VIEW */}
            {/* ========================================== */}
            {currentTab === 'profile' && (
              <>
                {loading ? (
                  <ActivityIndicator size="large" color="#FF6600" style={{marginTop: 50}} />
                ) : profileData ? (
                  <View style={{width: '100%'}}>
                    {/* User Info Card */}
                    <View style={styles.glassCard}>
                      <Text style={styles.profileName}>{profileData.profile.name}</Text>
                      <Text style={styles.profileDetails}>Age: {profileData.profile.age}</Text>
                      <View style={styles.statsRow}>
                        <View style={styles.statBox}>
                          <Text style={styles.statNumber}>{profileData.profile.total_scans}</Text>
                          <Text style={styles.statLabel}>Total Scans</Text>
                        </View>
                      </View>
                    </View>

                    {/* Progress Tracker / History List */}
                    <Text style={styles.sectionTitle}>Recent Scans</Text>
                    {profileData.history.map((scan: any, index: number) => (
                      <View key={index} style={[styles.glassCard, { marginTop: 10, padding: 15, alignItems: 'flex-start' }]}>
                        <Text style={styles.historyDate}>{scan.date}</Text>
                        <View style={styles.resultDivider} />
                        <Text style={styles.historyPreview} numberOfLines={3}>{scan.preview}</Text>
                      </View>
                    ))}
                    {profileData.history.length === 0 && (
                      <Text style={styles.placeholderText}>No scans yet. Go to the Scanner tab!</Text>
                    )}
                  </View>
                ) : (
                  <Text style={styles.placeholderText}>Could not load profile.</Text>
                )}
              </>
            )}

          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0C' },
  gradient: { flex: 1 },
  scrollContainer: { padding: 20, alignItems: 'center', paddingBottom: 50 },
  
  // Navigation Styles
  navBar: { flexDirection: 'row', width: '100%', justifyContent: 'center', marginTop: 10, paddingHorizontal: 20 },
  navBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  navBtnActive: { borderBottomColor: '#FF5A1F' },
  navText: { color: '#888C94', fontSize: 16, fontWeight: '600' },
  navTextActive: { color: '#FFF' },

  header: { width: '100%', marginBottom: 30, marginTop: 20, alignItems: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: '#FFFFFF' },
  subtitle: { fontSize: 12, color: '#888C94', fontWeight: '600', letterSpacing: 2, marginTop: 4 },
  
  glassCard: {
    width: '100%', borderRadius: 30, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: 20, alignItems: 'center',
  },
  
  // Profile Styles
  profileName: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 5 },
  profileDetails: { fontSize: 14, color: '#B0B3B8', marginBottom: 20 },
  statsRow: { flexDirection: 'row', width: '100%', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 15 },
  statBox: { alignItems: 'center' },
  statNumber: { fontSize: 22, fontWeight: 'bold', color: '#FF5A1F' },
  statLabel: { fontSize: 12, color: '#888C94', marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', width: '100%', marginTop: 30, marginBottom: 10, paddingLeft: 10 },
  historyDate: { fontSize: 14, fontWeight: 'bold', color: '#FF5A1F', marginBottom: 10 },
  historyPreview: { fontSize: 13, color: '#B0B3B8', lineHeight: 20 },

  // Scanner Styles (Same as before)
  previewContainer: { width: '100%', height: 220, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.3)', marginBottom: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  placeholderBox: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: '#666', fontSize: 14, fontWeight: '500', textAlign: 'center' },
  scanBtn: { backgroundColor: '#FF5A1F', width: '100%', paddingVertical: 18, borderRadius: 25, alignItems: 'center', elevation: 8 },
  scanBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginVertical: 20, paddingHorizontal: 20 },
  line: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  orText: { marginHorizontal: 15, color: '#666', fontSize: 12, fontWeight: '600' },
  uploadBtn: { paddingVertical: 16, width: '100%', alignItems: 'center', borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.05)' },
  uploadBtnText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  loaderContainer: { marginVertical: 30, alignItems: 'center' },
  loaderText: { marginTop: 12, color: '#FF5A1F', fontWeight: '500' },
  resultHeaderRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 15 },
  iconPlaceholder: { width: 8, height: 20, backgroundColor: '#FF5A1F', borderRadius: 4, marginRight: 10 },
  resultHeader: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  resultDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', width: '100%', marginBottom: 15 },
  resultText: { color: '#B0B3B8', fontSize: 14, lineHeight: 22, width: '100%' }
});