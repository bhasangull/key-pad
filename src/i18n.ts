export type Lang = 'tr' | 'en';
export const labels = {
  "tr": {
    "lab.keyPad.title": "Tuş Takımı",
    "lab.keyPad.directions": "Yön düğmeleri",
    "lab.keyPad.soundOn": "Ses açık",
    "lab.keyPad.soundOff": "Ses kapalı",
    "lab.keyPad.up": "Yukarı",
    "lab.keyPad.left": "Sol",
    "lab.keyPad.down": "Aşağı",
    "lab.keyPad.right": "Sağ"
  },
  "en": {
    "lab.keyPad.title": "Key Pad",
    "lab.keyPad.directions": "Direction buttons",
    "lab.keyPad.soundOn": "Sound on",
    "lab.keyPad.soundOff": "Sound off",
    "lab.keyPad.up": "Up",
    "lab.keyPad.left": "Left",
    "lab.keyPad.down": "Down",
    "lab.keyPad.right": "Right"
  }
};
export const useTranslations = (lang: Lang) => (key: keyof typeof labels.en) => labels[lang][key];
