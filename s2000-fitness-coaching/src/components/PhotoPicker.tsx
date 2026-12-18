import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Alert, Image, StyleSheet, View } from 'react-native'

import { Button, ErrorText } from '@/components/ui'
import { imageProblem, type PickedImage } from '@/lib/images'
import { colors, radius, space } from '@/lib/theme'

/**
 * Picks one photo from the gallery or the camera. Re-encoded as a JPEG (quality 0.8): an iPhone's HEIC, which the server
 * cannot read, comes back as a JPEG too. Location and other metadata are not asked for (`exif` stays off), and the
 * server strips what is left.
 */
async function pick(source: 'library' | 'camera'): Promise<PickedImage | 'denied' | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.8,
    exif: false,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  }
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) return 'denied'
  }
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  if (result.canceled || result.assets.length === 0) return null
  const asset = result.assets[0]
  return { uri: asset.uri, mimeType: asset.mimeType ?? null, fileSize: asset.fileSize ?? null, fileName: asset.fileName ?? null }
}

/** Asks where the photo comes from, then picks it; `onPicked` gets a photo the server will take. */
export function choosePhoto(onPicked: (image: PickedImage) => void, onProblem: (message: string) => void) {
  const run = (source: 'library' | 'camera') => {
    pick(source)
      .then((picked) => {
        if (picked === null) return
        if (picked === 'denied') {
          onProblem('Kamera izni verilmedi. Ayarlar → S2000 Fitness Coaching → Kamera ile açabilirsin.')
          return
        }
        const problem = imageProblem(picked)
        if (problem) onProblem(problem)
        else onPicked(picked)
      })
      .catch((error: unknown) => onProblem(error instanceof Error ? error.message : 'Fotoğraf seçilemedi.'))
  }
  Alert.alert('Fotoğraf ekle', undefined, [
    { text: 'Fotoğraf çek', onPress: () => run('camera') },
    { text: 'Galeriden seç', onPress: () => run('library') },
    { text: 'Vazgeç', style: 'cancel' },
  ])
}

/** A "choose a photo" button with the chosen photo's preview and a way to choose again. */
export function PhotoField({ image, onChange, label = 'Fotoğraf seç' }: { image: PickedImage | null; onChange: (image: PickedImage | null) => void; label?: string }) {
  const [problem, setProblem] = useState<string | null>(null)
  const open = () => {
    setProblem(null)
    choosePhoto(onChange, setProblem)
  }
  return (
    <View style={{ gap: space.sm }}>
      {image ? <Image source={{ uri: image.uri }} style={styles.preview} resizeMode="cover" accessibilityLabel="Seçilen fotoğraf" /> : null}
      <Button label={image ? 'Başka fotoğraf seç' : label} variant="secondary" onPress={open} />
      {problem ? <ErrorText>{problem}</ErrorText> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
})
