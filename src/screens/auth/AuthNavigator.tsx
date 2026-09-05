import React, { useState } from 'react';
import { LoginScreen } from './LoginScreen';
import { SignupScreen } from './SignupScreen';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';

type AuthScreenType = 'login' | 'signup' | 'forgot_password';

export const AuthNavigator: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<AuthScreenType>('login');

  switch (currentScreen) {
    case 'signup':
      return <SignupScreen onNavigateLogin={() => setCurrentScreen('login')} />;
    case 'forgot_password':
      return (
        <ForgotPasswordScreen onNavigateLogin={() => setCurrentScreen('login')} />
      );
    case 'login':
    default:
      return (
        <LoginScreen
          onNavigateSignup={() => setCurrentScreen('signup')}
          onNavigateForgotPassword={() => setCurrentScreen('forgot_password')}
        />
      );
  }
};
