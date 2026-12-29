import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  PublicVerify: undefined;
};

export type DashboardStackParamList = {
  DashboardHome: undefined;
  RequestDetail: { requestId: string };
  AdminUsers: undefined;
  AdminCor: undefined;
  AdminReports: undefined;
};

export type CertificatesStackParamList = {
  CertificatesList: undefined;
  CertificateDetail: { certId: string; verificationCode: string };
};

export type MainTabParamList = {
  Dashboard: NavigatorScreenParams<DashboardStackParamList> | undefined;
  RequestCheckup: undefined;
  CertificatesTab: NavigatorScreenParams<CertificatesStackParamList>;
  AdminUsersTab: undefined;
  AdminCorTab: undefined;
  AdminReportsTab: undefined;
};

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Profile: undefined;
};
