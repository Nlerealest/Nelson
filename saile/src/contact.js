// Reaching clients: phone call, SMS and WhatsApp through the phone's own apps.

import { Linking, Platform, Share } from 'react-native';
import { intlPhone } from './logic';

export function call(phone) {
  return Linking.openURL(`tel:${String(phone).replace(/\s/g, '')}`);
}

export function sms(phone, body) {
  const sep = Platform.OS === 'ios' ? '&' : '?';
  return Linking.openURL(`sms:${String(phone).replace(/\s/g, '')}${sep}body=${encodeURIComponent(body)}`);
}

export function whatsapp(phone, body) {
  return Linking.openURL(`https://wa.me/${intlPhone(phone)}?text=${encodeURIComponent(body)}`);
}

export function shareText(message, title) {
  return Share.share({ message, title });
}
