import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  PublicVerify: undefined;
};

export type CertificatesStackParamList = {
  CertificatesList: undefined;
  CertificateDetail: { certId: string; verificationCode: string };
};

export type MainTabParamList = {
  Dashboard: undefined;
  RequestCheckup: undefined;
  CertificatesTab: NavigatorScreenParams<CertificatesStackParamList>;
  VerifyQR: undefined;
  Profile: undefined;
};
