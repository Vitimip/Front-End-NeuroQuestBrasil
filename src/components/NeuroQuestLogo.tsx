import React from 'react';
import {
    Image,
    ImageStyle,
    StyleProp,
    StyleSheet,
    View,
    ViewStyle,
} from 'react-native';

const LOGO_SOURCE = require('../../assets/neuroquest-logo.png');

export type LogoSize = 'sm' | 'lg' | 'xl';

interface NeuroQuestLogoProps {
    size?: LogoSize;
    compact?: boolean;
    style?: StyleProp<ViewStyle>;
    imageStyle?: StyleProp<ImageStyle>;
}

const DIMENSIONS: Record<LogoSize, { width: number; height: number }> = {
    sm: { width: 48, height: 36 },   // Sucinto no HUD (4:3)
    lg: { width: 168, height: 126 }, // Destaque no Certificado (4:3)
    xl: { width: 224, height: 168 }, // Grande na Tela Inicial (4:3)
};

const COMPACT_DIMENSIONS: Record<LogoSize, { width: number; height: number }> = {
    sm: { width: 44, height: 33 },
    lg: { width: 136, height: 102 },
    xl: { width: 176, height: 132 },
};

export const NeuroQuestLogo: React.FC<NeuroQuestLogoProps> = ({
                                                                  size = 'sm',
                                                                  compact = false,
                                                                  style,
                                                                  imageStyle,
                                                              }) => {
    const isSmall = size === 'sm';
    const dim = compact ? COMPACT_DIMENSIONS[size] : DIMENSIONS[size];

    return (
        <View style={[styles.wrapper, isSmall && styles.hudBadge, style]}>
            <Image
                source={LOGO_SOURCE}
                resizeMode="contain"
                style={[
                    styles.image,
                    { width: dim.width, height: dim.height },
                    imageStyle,
                ]}
            />
        </View>
    );
};

export function getLogoAssetUri(): string | null {
    try {
        const resolved = Image.resolveAssetSource(LOGO_SOURCE);
        return resolved?.uri ?? null;
    } catch {
        return null;
    }
}

const styles = StyleSheet.create({
    wrapper: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    hudBadge: {
        backgroundColor: '#faf8f5',
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 7,
        borderWidth: 1.5,
        borderColor: '#d97706',
    },
    image: {
        aspectRatio: 4 / 3,
        borderRadius: 6,
    },
});