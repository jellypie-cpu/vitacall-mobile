import { useEffect } from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppStackParamList,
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
import { AdminUsersScreen } from '../screens/AdminUsersScreen';
import { AdminCorScreen } from '../screens/AdminCorScreen';
import { AdminReportsScreen } from '../screens/AdminReportsScreen';
import { RequestCheckupScreen } from '../screens/RequestCheckupScreen';
import { CertificatesScreen } from '../screens/CertificatesScreen';
import { CertificateDetailScreen } from '../screens/CertificateDetailScreen';
import { VerifyQRScreen } from '../screens/VerifyQRScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ErrorStateView, LoadingView } from '../components/StateViews';
import { PopupToast } from '../components/PopupToast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { HeaderActions } from '../components/HeaderActions';
import { COLORS } from '../constants/theme';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();
const DashboardStack = createNativeStackNavigator<DashboardStackParamList>();
const CertStack = createNativeStackNavigator<CertificatesStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function DashboardNavigator() {
  return (
    <DashboardStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy },
        headerShadowVisible: false,
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerRight: () => <HeaderActions />,
        animation: 'slide_from_right',
      }}
    >
      <DashboardStack.Screen
        name="DashboardHome"
        component={DashboardScreen}
        options={{
          title: '',
          headerLeft: () => (
            <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }}>
              Vita<Text style={{ color: COLORS.gold }}>Call</Text>
            </Text>
          ),
        }}
      />
      <DashboardStack.Screen
        name="RequestDetail"
        component={RequestDetailScreen}
        options={{ title: 'Request Details' }}
      />
      <DashboardStack.Screen
        name="AdminUsers"
        component={AdminUsersScreen}
        options={{ title: 'Manage Users' }}
      />
      <DashboardStack.Screen
        name="AdminCor"
        component={AdminCorScreen}
        options={{ title: 'COR Validation' }}
      />
      <DashboardStack.Screen
        name="AdminReports"
        component={AdminReportsScreen}
        options={{ title: 'System Reports' }}
      />
    </DashboardStack.Navigator>
  );
}

function CertificatesNavigator() {
  return (
    <CertStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy },
        headerShadowVisible: false,
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerRight: () => <HeaderActions />,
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
  const isAdmin = role === 'admin';
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: COLORS.navy },
        headerShadowVisible: false,
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        headerRight: () => <HeaderActions />,
        tabBarActiveTintColor: COLORS.navy,
        tabBarInactiveTintColor: '#64748B',
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 58 + bottomPadding,
          paddingTop: 6,
          paddingBottom: bottomPadding,
          shadowColor: '#0B162C',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
          elevation: 8,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const iconMap: Record<
            keyof MainTabParamList,
            [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]
          > = {
            Dashboard: ['home', 'home-outline'],
            RequestCheckup: ['medkit', 'medkit-outline'],
            CertificatesTab: ['document-text', 'document-text-outline'],
            AdminUsersTab: ['people', 'people-outline'],
            AdminCorTab: ['shield-checkmark', 'shield-checkmark-outline'],
            AdminReportsTab: ['bar-chart', 'bar-chart-outline'],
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
      {!isAdmin ? (
        <Tab.Screen
          name="CertificatesTab"
          component={CertificatesNavigator}
          options={{ title: 'Certificates', headerShown: false }}
        />
      ) : null}
      {isAdmin ? (
        <Tab.Screen
          name="AdminUsersTab"
          component={AdminUsersScreen}
          options={{ title: 'Users' }}
        />
      ) : null}
      {isAdmin ? (
        <Tab.Screen
          name="AdminCorTab"
          component={AdminCorScreen}
          options={{ title: 'COR' }}
        />
      ) : null}
      {isAdmin ? (
        <Tab.Screen
          name="AdminReportsTab"
          component={AdminReportsScreen}
          options={{ title: 'Reports' }}
        />
      ) : null}
    </Tab.Navigator>
  );
}

function AuthenticatedNavigator() {
  return (
    <AppStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        animation: 'slide_from_right',
      }}
    >
      <AppStack.Screen
        name="MainTabs"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />
      <AppStack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          headerRight: () => <HeaderActions />,
        }}
      />
    </AppStack.Navigator>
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
          <AuthenticatedNavigator />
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
