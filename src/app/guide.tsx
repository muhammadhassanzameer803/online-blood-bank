import { View } from 'react-native';
import { Body, Card, Heading, Icon, Rise, Row, Screen, Small, Strong, type IconName } from '@/components/ui';
import { color } from '@/lib/theme';

const PARTS: [IconName, string, string[]][] = [
  ['user-check', 'Who can usually donate', ['Healthy adults from 18, usually up to 60 or 65', 'At least 50 kg', 'About three months since the last whole blood donation', 'No fever, infection or antibiotics right now']],
  ['calendar', 'Before you go', ['Sleep well and eat a normal, light meal', 'Drink an extra half litre of water', 'Bring your identity card', 'Tell the staff about any medicine, illness, recent surgery, tattoo or pregnancy']],
  ['droplet', 'What happens', ['A short health check and a finger-prick test', 'Giving blood takes about ten minutes, the whole visit about an hour', 'The blood is tested before it reaches a patient']],
  ['coffee', 'Afterwards', ['Rest for 10 to 15 minutes and have something to drink', 'No heavy lifting or hard exercise that day', 'Feeling faint? Lie down and raise your legs', 'Contact the blood bank if you become ill in the days after']],
];

export default function Guide() {
  return (
    <Screen title="Donating blood" back>
      <Body>General advice, in line with World Health Organization guidance. The staff at the blood bank always decide whether you can donate.</Body>
      {PARTS.map(([icon, title, lines], i) => <Rise key={title} index={i}><Card style={{ gap: 12 }}><Row><Icon name={icon} tint={color.brand} /><Heading>{title}</Heading></Row>
        {lines.map((line) => <Row key={line} style={{ alignItems: 'flex-start' }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color.blush, marginTop: 9 }} /><Body style={{ flex: 1 }}>{line}</Body></Row>)}</Card></Rise>)}
      <Card style={{ backgroundColor: color.brandSoft, boxShadow: 'none', gap: 4 }}><Strong tint={color.brandDark}>Giving blood is a gift</Strong><Body tint={color.ink}>Never pay for blood or accept money for it. If someone asks for payment, stop and block them.</Body></Card>
      <Small>In an emergency, go to the nearest hospital or call 1122. This app does not replace either.</Small>
    </Screen>
  );
}
