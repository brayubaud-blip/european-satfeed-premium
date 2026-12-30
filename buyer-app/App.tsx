import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import Login from './src/pages/Login';
import Register from './src/pages/Register';
import Profile from './src/pages/Profile';
import Download from './src/pages/Download';

type Screen = 'login' | 'register' | 'profile' | 'download';

export default function App() {
  const [screen, setScreen] = useState<Screen>('login');
  const [verified, setVerified] = useState(false);
  const [mockPremiumMember, setMockPremiumMember] = useState(false);

  const finishRegistration = () => {
    // UI preview only: this is not a real Telegram or Premium verification.
    setMockPremiumMember(true);
    setScreen('profile');
  };

  const signOut = () => {
    setVerified(false);
    setMockPremiumMember(false);
    setScreen('login');
  };

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="#080F20" />
      {screen === 'login' && (
        <Login
          onVerified={() => {
            setVerified(true);
            setScreen('register');
          }}
          onPreview={() => setScreen('profile')}
        />
      )}
      {screen === 'register' && (
        <Register
          verified={verified}
          onCreated={finishRegistration}
          onBack={() => setScreen('login')}
        />
      )}
      {screen === 'profile' && (
        <Profile
          onSignOut={signOut}
          onDownload={() => setScreen('download')}
        />
      )}
      {screen === 'download' && (
        <Download
          isMember={mockPremiumMember}
          onContinueWithTelegram={() => setScreen('login')}
          onBack={() => setScreen('profile')}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#080F20' },
});