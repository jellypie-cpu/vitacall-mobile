import { Image, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

interface SignatureImageProps {
  uri: string;
  height?: number;
}

export function extractSvgXml(uri: string): string | null {
  if (uri.startsWith('data:image/svg+xml;utf8,')) {
    try {
      return decodeURIComponent(uri.slice('data:image/svg+xml;utf8,'.length));
    } catch {
      return uri.slice('data:image/svg+xml;utf8,'.length);
    }
  }
  return null;
}

export function SignatureImage({ uri, height = 84 }: SignatureImageProps) {
  const xml = extractSvgXml(uri);

  if (xml) {
    return (
      <View style={[styles.wrap, { height }]}>
        <SvgXml xml={xml} width="100%" height={height} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[styles.img, { height }]}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  img: {
    width: '100%',
  },
});
