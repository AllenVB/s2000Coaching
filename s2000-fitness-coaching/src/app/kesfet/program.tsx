import { View } from 'react-native'

import { askForAccount } from '@/components/accountGate'
import { Catalogue } from '@/components/Catalogue'
import { Body, Button, Eyebrow, Screen, Title } from '@/components/ui'
import { space } from '@/lib/theme'

/**
 * The programme builder as a visitor sees it: the whole exercise catalogue to browse, and the buttons that would
 * build a programme, which ask for an account because a programme is saved to one.
 */
export default function OpenProgramBuilder() {
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Program oluştur</Eyebrow>
        <Title>Kendi programını kur</Title>
        <Body muted>
          Hareket kütüphanesine göz at. Program oluşturup kaydetmek için hesabın olmalı; giriş yapınca programın
          Planlarım'ın yanında durur ve antrenmanlarını ona göre girersin.
        </Body>
      </View>
      <Button label="Yeni program oluştur" onPress={() => askForAccount('Program oluşturmak')} />
      <Catalogue onPick={() => askForAccount('Programına hareket eklemek')} />
    </Screen>
  )
}
