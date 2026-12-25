import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../context/SettingsContext';

export default function DefinitionCard({ item, onCopy }) {
  const { theme } = useSettings();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.highlightBg,
          borderColor: theme.colors.highlightBorder,
          borderRadius: theme.radius.md,
        },
      ]}
    >
      <View style={styles.header}>
        <Text
          style={[
            styles.term,
            {
              color: theme.colors.text,
              fontSize: theme.typography.sizes.md,
              fontWeight: theme.typography.weights.bold,
            },
          ]}
        >
          {item.term}
        </Text>
        {onCopy ? (
          <TouchableOpacity
            onPress={() => onCopy(item)}
            accessibilityLabel={`Copy definition for ${item.term}`}
            style={styles.copyBtn}
          >
            <Ionicons name="copy-outline" size={18} color={theme.colors.text} />
          </TouchableOpacity>
        ) : null}
      </View>
      <Text
        style={{
          color: theme.colors.text,
          fontSize: theme.typography.sizes.sm,
          lineHeight: 20,
        }}
      >
        {item.definition}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 12,
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  term: {
    flex: 1,
    paddingRight: 8,
  },
  copyBtn: {
    padding: 4,
  },
});
