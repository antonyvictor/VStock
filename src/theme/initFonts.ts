import React from 'react';
import * as RN from 'react-native';

const TEXT_STYLE_PROPS = new Set([
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textDecorationLine',
  'textDecorationStyle',
  'textDecorationColor',
  'textTransform',
  'writingDirection',
  'fontStyle',
  'includeFontPadding',
]);

// 1. Intercept StyleSheet.create to ensure all text style definitions include Poppins
const originalStyleSheetCreate = RN.StyleSheet.create;

(RN.StyleSheet as any).create = function <T>(styles: T): T {
  const enhancedStyles: any = {};
  for (const key in styles) {
    const style: any = (styles as any)[key];
    if (style && typeof style === 'object') {
      const hasTextProp = Object.keys(style).some((prop) => TEXT_STYLE_PROPS.has(prop));
      if (hasTextProp && !style.fontFamily) {
        enhancedStyles[key] = {
          ...style,
          fontFamily: 'Poppins',
        };
        continue;
      }
    }
    enhancedStyles[key] = style;
  }
  return originalStyleSheetCreate(enhancedStyles) as any;
};

// 2. Wrap Text and TextInput components to guarantee Poppins for all text elements
const OriginalText = RN.Text;
const OriginalTextInput = RN.TextInput;

const defaultTextStyle = { fontFamily: 'Poppins' };

const PatchedText = React.forwardRef<any, any>((props, ref) => {
  const { style, ...rest } = props;
  return React.createElement(OriginalText, {
    ...rest,
    ref,
    style: [defaultTextStyle, style],
  });
});

Object.assign(PatchedText, OriginalText);
PatchedText.displayName = 'Text';

const PatchedTextInput = React.forwardRef<any, any>((props, ref) => {
  const { style, ...rest } = props;
  return React.createElement(OriginalTextInput, {
    ...rest,
    ref,
    style: [defaultTextStyle, style],
  });
});

Object.assign(PatchedTextInput, OriginalTextInput);
PatchedTextInput.displayName = 'TextInput';

try {
  Object.defineProperty(RN, 'Text', {
    configurable: true,
    enumerable: true,
    get: () => PatchedText,
  });

  Object.defineProperty(RN, 'TextInput', {
    configurable: true,
    enumerable: true,
    get: () => PatchedTextInput,
  });
} catch (e) {
  (RN as any).Text = PatchedText;
  (RN as any).TextInput = PatchedTextInput;
}
