import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';

const URL_REGEX = /(https?:\/\/[^\s]+)/gi;

export const ClickableNotificationContent: React.FC<{
  message: string;
  link?: string;
  fontSize?: number;
}> = ({ message, link, fontSize = 13 }) => {
  const { colors } = useAuth();
  const parts = String(message || '').split(URL_REGEX);
  const cleanLink = typeof link === 'string' ? link.trim() : '';

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => null);
  };

  return (
    <View style={{ marginTop: 4 }}>
      <Text style={{ fontSize, color: colors.textMuted, lineHeight: fontSize * 1.4 }}>
        {parts.map((part, idx) =>
          /^https?:\/\/\S+$/i.test(part) ? (
            <Text
              key={`${idx}-${part}`}
              onPress={() => openUrl(part)}
              style={{ color: colors.primary, textDecorationLine: 'underline', fontWeight: '600' }}
            >
              {part}
            </Text>
          ) : (
            <Text key={`${idx}-txt`}>{part}</Text>
          )
        )}
      </Text>
      {cleanLink ? (
        <Pressable
          onPress={() => openUrl(cleanLink)}
          style={{
            marginTop: 8,
            alignSelf: 'flex-start',
            backgroundColor: colors.primary,
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: 8,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
            Open Link / Update →
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};
