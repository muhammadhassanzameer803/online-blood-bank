import { Body, Card, Heading, Screen, Small } from '@/components/ui';

const PARTS = [
  ['What is stored', 'Your name, email, phone number, city, blood group, last donation date, requests, chats and donation history. Your password and recovery code are stored only as hashes that cannot be read back.'],
  ['Your location', 'A position rounded to about one kilometre, or your city’s centre if you choose it from the list. The app asks for your location only when you tap “Use my location”.'],
  ['What others see', 'People who are signed in can see your first name and an initial, blood group, city, approximate position and number of confirmed donations. Your full name and phone number are shown only to someone after you have both agreed. Your email is never shown.'],
  ['Who else is involved', 'The site runs on Vercel, and the database on Neon in Singapore. Map pictures and the list of hospitals come from OpenStreetMap, which receives your internet address when the map loads. There are no adverts and no tracking.'],
  ['The helper', 'When the helper uses AI, the words you type there are sent to Claude, made by Anthropic, to write the answer or fill in the form. Phone numbers are removed first, and your name and account are never sent with them. When AI is off, everything is answered on our own server. Helper chats are not saved here.'],
  ['Your control', 'Switch off “Available to donate” to disappear from searches. Block anyone from their page or your chat. Delete your account in your profile, and everything linked to it is removed.'],
];

export default function Privacy() {
  return (
    <Screen title="Privacy" back>
      {PARTS.map(([title, text]) => <Card key={title} style={{ gap: 6 }}><Heading>{title}</Heading><Body>{text}</Body></Card>)}
      <Small>BloodConnect is a student project by Muhammad Hassan Zameer.</Small>
    </Screen>
  );
}
