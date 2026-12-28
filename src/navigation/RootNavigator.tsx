import { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import {
  AuthStackParamList,
  CertificatesStackParamList,
  DashboardStackParamList,
  MainTabParamList,
} from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { RequestDetailScreen } from '../screens/RequestDetailScreen';
import { RequestCheckupScreen } from '../screens/RequestCheckupScreen';
import { CertificatesScreen } from '../screens/CertificatesScreen';
import { CertificateDetailScreen } from '../screens/CertificateDetailScreen';
import { VerifyQRScreen } from '../screens/VerifyQRScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ErrorStateView, LoadingView } from '../components/StateViews';
import { PopupToast } from '../components/PopupToast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { COLORS } from '../constants/theme';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const DashboardStack = createNativeStackNavigator<DashboardStackParamList>();
const CertStack = createNativeStackNavigator<CertificatesStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function DashboardNavigator() {
  return (
    <DashboardStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        animation: 'slide_from_right',
      }}
    >
      <DashboardStack.Screen
        name="DashboardHome"
        component={DashboardScreen}
        options={{ title: 'Home' }}
      />
      <DashboardStack.Screen
        name="RequestDetail"
        component={RequestDetailScreen}
        options={{ title: 'Request Details' }}
      />
    </DashboardStack.Navigator>
  );
}

function CertificatesNavigator() {
  return (
    <CertStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        animation: 'slide_from_right',
      }}
    >
      <CertStack.Screen
        name="CertificatesList"
        component={CertificatesScreen}
        options={{ title: 'My Certificates' }}
      />
      <CertStack.Screen
        name="CertificateDetail"
        component={CertificateDetailScreen}
        options={{ title: 'Certificate Details' }}
      />
    </CertStack.Navigator>
  );
}

function MainTabNavigator() {
  const role = useAuthStore((s) => s.user?.role);
  const isStudent = role === 'requester';

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: COLORS.navy },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: COLORS.navy,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 62,
          paddingTop: 6,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const iconMap: Record<
            keyof MainTabParamList,
            [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]
          > = {
            Dashboard: ['home', 'home-outline'],
            RequestCheckup: ['medkit', 'medkit-outline'],
            CertificatesTab: ['document-text', 'document-text-outline'],
            Profile: ['person', 'person-outline'],
          };
          const [activeIcon, inactiveIcon] = iconMap[route.name];
          return <Ionicons name={focused ? activeIcon : inactiveIcon} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardNavigator}
        options={{ title: 'Home', headerShown: false }}
      />
      {isStudent ? (
        <Tab.Screen
          name="RequestCheckup"
          component={RequestCheckupScreen}
          options={{ title: 'Request' }}
        />
      ) : null}
      <Tab.Screen
        name="CertificatesTab"
        component={CertificatesNavigator}
        options={{ title: 'Certificates', headerShown: false }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const user = useAuthStore((s) => s.user);
  const isHydrating = useAuthStore((s) => s.isHydrating);
  const hydrationError = useAuthStore((s) => s.hydrationError);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  if (isHydrating) {
    return <LoadingView message="Checking saved VitaCall session..." />;
  }

  if (hydrationError) {
    return (
      <ErrorStateView
        message={hydrationError}
        onRetry={() => void hydrateSession()}
      />
    );
  }

  return (
    <>
      <NavigationContainer>
        {user ? (
          <MainTabNavigator />
        ) : (
          <AuthStack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: COLORS.navy },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
              animation: 'slide_from_right',
            }}
          >
            <AuthStack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
            <AuthStack.Screen
              name="Register"
              component={RegisterScreen}
              options={{ title: 'Student Registration' }}
            />
            <AuthStack.Screen
              name="PublicVerify"
              component={VerifyQRScreen}
              options={{ title: 'Verify Certificate (Public)' }}
            />
          </AuthStack.Navigator>
        )}
      </NavigationContainer>
      <PopupToast />
      <ConfirmDialog />
    </>
  );
}
