/**
 * The outline of a body seen from the front and from the back, one polygon per muscle (null for the head, neck and
 * knees), in a 100 × 200 box. Both views are scaled to the same height so the figure keeps its size when it turns.
 *
 * The shapes come from react-body-highlighter 2.0.5 (https://github.com/giavinh79/react-body-highlighter), rescaled:
 *
 * MIT License — Copyright (c) 2020 GV79
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice
 * and this permission notice shall be included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import type { Muscle } from '@/lib/muscleMap'

export interface BodyShape {
  muscle: Muscle | null
  points: string
}

export const FRONT_BODY: BodyShape[] = [
  { muscle: 'chest', points: '51.8,43.7 51,57.2 58,60.1 67.8,57.6 70.7,49.5 62.1,43.7' },
  { muscle: 'chest', points: '29.7,48.6 31.4,57.6 40.8,60.1 48.2,57.2 47.7,44.1 37.5,44.1' },
  { muscle: 'obliques', points: '68.6,65.4 67.4,59.3 58.8,61.7 60,66.2 60.4,85.5 65.8,81 66.6,72' },
  { muscle: 'obliques', points: '33.8,80.6 33,74 31,65.4 32.2,59.3 40.8,61.3 39.2,65.4 39.2,85.9' },
  { muscle: 'abs', points: '56.3,61.3 58,66.2 58.4,80.2 58.4,94.9 56.3,100.6 55.1,106.3 51.4,110 51,86.7 50.6,69.5 51,59.3' },
  { muscle: 'abs', points: '43.7,60.9 48.6,59.3 49,69.5 48.6,86.7 48.2,109.6 44.5,105.9 40.8,93.7 40.8,80.6 41.2,66.7' },
  { muscle: 'biceps', points: '16.7,70.3 17.9,73.6 22.8,68.3 28.9,56 27.7,51.5 20.3,58.1' },
  { muscle: 'biceps', points: '71.5,51.5 70.3,56.8 76.4,68.3 81.7,74 82.9,71.2 78.8,57.6' },
  { muscle: 'triceps', points: '69.4,57.6 69.4,63.8 76,74.8 77.6,72.4 75.6,69.5' },
  { muscle: 'triceps', points: '22.4,71.6 29.7,57.6 29.7,63 22.8,75.2' },
  { muscle: null, points: '55.5,25.7 50.6,35.6 50.6,41.3 61.7,42.1 70.7,47 69.4,38.8 63.3,37.2 58.4,32.7' },
  { muscle: null, points: '28.9,47 30.2,39.2 36.3,37.2 41.2,32.3 44.5,26.6 49,36 48.6,41.3 37.9,41.7' },
  { muscle: 'frontDelts', points: '78.4,55.2 79.7,49.9 79.3,43.3 76,40.1 71.1,38.4 72.3,45 71.5,49.5' },
  { muscle: 'frontDelts', points: '28.1,49.5 21.2,55.2 19.9,49.9 20.3,42.9 24.4,39.2 28.5,39.2 26.9,45.4' },
  { muscle: null, points: '42.4,4.9 40,13.9 42,21.6 46.1,25.3 49.8,27.4 54.7,24.5 57.6,21.2 59.2,12.2 57.2,4.5 49.8,2' },
  { muscle: 'abductors', points: '52.7,112.5 54.3,127.2 60,112.5 62.1,102.3 64.9,96.5 60,94.9 56.8,106.8' },
  { muscle: 'abductors', points: '47.7,112.9 44.9,127.6 42,118.2 40.4,115.3 39.6,109.6 37.9,104.7 34.7,96.1 39.6,94.5 41.6,101.4 43.7,107.6' },
  { muscle: 'quadriceps', points: '34.7,101 37.1,110.4 37.1,130.1 34.2,139.5 31,135 29.3,122.3 28.1,113.7 29.3,103.1 32.2,96.9' },
  { muscle: 'quadriceps', points: '63.3,108 64.5,102.3 67,96.9 70.3,103.5 71.1,114.1 68.2,135.4 65.3,139.9 62.5,130.9 62.1,113.7' },
  { muscle: 'quadriceps', points: '38.7,131.7 38.3,114.5 41.2,120.7 44.5,131.7 42.8,137.4 40,148.5 36.3,148.9 35.5,142.4' },
  { muscle: 'quadriceps', points: '59.6,148.1 55.5,131.3 60.8,116.2 61.3,132.5 64.1,141.9 62.9,148.9' },
  { muscle: 'quadriceps', points: '32.6,140.7 26.5,148.1 25.7,139.1 25.7,129.7 26.9,116.6 29.3,135.8' },
  { muscle: 'quadriceps', points: '71.9,115.3 73.9,126.4 73.9,142.8 72.7,148.1 66.6,140.7 70.3,135.8' },
  { muscle: null, points: '33.8,142.4 34.7,145.6 35.5,149.7 36.3,153.4 35.1,159.1 29.7,159.1 27.3,155 27.3,149.7 30.2,146.4' },
  { muscle: null, points: '65.8,142.4 72.3,150.1 72.3,154.6 69.8,159.5 64.9,159.1 62.9,153.4' },
  { muscle: 'calves', points: '71.5,162.8 73.5,155.9 76.8,163.6 79.7,170.2 78.4,190.2 79.7,198 74.8,198' },
  { muscle: 'calves', points: '24.8,197.2 27.7,167.3 28.1,162.8 26.1,156.7 24.8,159.9 22.4,164 20.7,170.2 22,190.6 20.7,198' },
  { muscle: 'calves', points: '72.7,197.6 69.8,161.6 65.3,160.8 64.1,164.9 64.1,167.7 65.8,179.6' },
  { muscle: 'calves', points: '35.5,160.8 35.9,164.9 35.9,169.4 35.1,174.7 35.1,179.2 32.2,184.5 30.6,189.8 26.9,197.2 27.3,190.2 28.1,182.9 28.5,177.9 28.9,172.2 29.7,166.5 30.2,161.2' },
  { muscle: 'forearm', points: '6,90.8 10.1,77.3 14.6,72.4 16.2,76.5 19.1,75.7 4.4,99.8 -0.1,102.3' },
  { muscle: 'forearm', points: '84.6,72 83.3,75.7 80.1,75.2 95.2,100.6 100.1,102.7 93.6,91.6 89.9,78.5' },
  { muscle: 'forearm', points: '77.6,74.4 77.6,79.7 80.5,86.3 85.4,92 92.4,103.5 94.8,101.8' },
  { muscle: 'forearm', points: '6.8,103.5 13.4,92.8 18.7,86.3 21.6,79.3 21.2,74 4.8,101' },
]

export const BACK_BODY: BodyShape[] = [
  { muscle: null, points: '50.6,2 46.4,2.8 41.8,6.9 41.5,13.4 45.6,19.8 55.1,19.8 58.2,14.1 58.5,6.2 55.1,3.1' },
  { muscle: 'trapezius', points: '45.3,21.3 47.9,21.3 47.5,36.1 47.9,59.6 39.6,49.4 36.9,38.4 33.1,34.6 40.3,31.6 44.5,26.3' },
  { muscle: 'trapezius', points: '52.1,21.3 55.1,21.3 55.9,26.3 59.7,31.2 66.9,34.6 63.1,38 60.4,49.4 52.1,59.6 52.8,36.1' },
  { muscle: 'rearDelts', points: '31.6,35 25.9,36.9 21,41.4 21.8,49.8 27.1,46 29.7,43.3' },
  { muscle: 'rearDelts', points: '68.8,35 75.2,37.3 79,41.8 78.2,49.8 72.2,45.6 69.9,42.2' },
  { muscle: 'upperBack', points: '33.1,36.5 30.5,45.6 30.9,51.3 35.8,69.1 47.5,65.3 47.5,61.1 38.1,50.1 35.4,38.8' },
  { muscle: 'upperBack', points: '66.9,36.5 69.5,46 69.1,52 64.2,69.1 52.5,65.3 52.5,61.1 61.9,50.5 64.6,39.2' },
  { muscle: 'triceps', points: '29.3,46.4 21.4,51.7 18.3,66.4 20.2,74.8 24.8,58.9 29.3,51.7' },
  { muscle: 'triceps', points: '71,46.7 78.6,51.7 82,67.2 79.8,75.2 74.8,58.1 70.7,51.7' },
  { muscle: 'triceps', points: '29.3,53.9 29.3,63 25.9,69.1 22.5,71 25.5,60.4' },
  { muscle: 'triceps', points: '70.3,53.9 74.1,59.6 77.1,71 73.7,69.1 70.3,63.4' },
  { muscle: 'lowerBack', points: '47.9,66.8 36.2,70.6 36.9,76.3 49.4,93 47.2,75.9' },
  { muscle: 'lowerBack', points: '52.1,66.8 63.8,70.6 63.1,76.3 50.6,93 52.8,76.7' },
  { muscle: 'forearm', points: '82.4,69.5 86.6,76.3 88.5,85.8 94.5,96.8 91.1,94.9 83.9,81.6 80.5,76.7' },
  { muscle: 'forearm', points: '17.6,69.5 13.4,76.7 11.5,85.4 5.5,96.8 8.9,94.9 16.4,80.9 19.5,75.9' },
  { muscle: 'forearm', points: '77.9,72.9 74.5,71.4 76,77.4 86.6,94.5 88.5,99.1 89.6,95.3' },
  { muscle: 'forearm', points: '22.1,72.9 25.2,71.4 24,77.1 13.8,93.7 11.5,98.7 10,95.3' },
  { muscle: 'glutes', points: '45.3,90.7 32.4,98.7 32,107.8 33.5,114.2 47.5,110 49.4,104.4' },
  { muscle: 'glutes', points: '54.7,90.3 50.9,104 52.1,109.7 66.1,114.2 67.6,108.2 67.2,98.7' },
  { muscle: 'adductors', points: '48.3,111.6 45.3,111.6 42.2,113.8 45.6,130.5 48.7,122.9 49.1,117.2' },
  { muscle: 'adductors', points: '51.7,111.2 55.1,111.9 58.2,114.2 54.4,130.5 51.7,123.3 50.9,117.2' },
  { muscle: 'hamstrings', points: '31.2,110.8 33.1,117.2 38.1,114.2 36.9,122.6 36.2,135.8 31.6,143 31.2,132.8 30.1,127.9 29.7,119.1' },
  { muscle: 'hamstrings', points: '69.1,110.4 67.2,116.9 62.3,114.2 63.8,123.7 64.6,135.8 68.8,143 69.1,133.6 70.3,128.6 71,119.5' },
  { muscle: 'hamstrings', points: '40,113.8 44.9,132 41.5,150.6 37.7,138.1 38.4,122.6' },
  { muscle: 'hamstrings', points: '60.4,113.8 61.9,123.3 62.7,138.5 58.9,150.6 55.5,132.4' },
  { muscle: null, points: '36.2,138.5 33.1,143.8 35.4,150.2 38.8,146.8' },
  { muscle: null, points: '64.6,138.9 61.6,147.2 65,150.2 67.2,143.8' },
  { muscle: 'calves', points: '31.6,144.9 30.9,151 27.4,162 26.7,173.7 28.2,177.5 30.9,174.1 32,162.4 33.9,154.4 33.9,150.6' },
  { muscle: 'calves', points: '38.8,149.1 36.9,151.4 35,155.2 33.1,162.7 32.4,173 35.8,180.2 40,171.8 40.3,152.5' },
  { muscle: 'calves', points: '61.6,149.1 60,152.1 60.4,171.8 64.6,179.8 68.4,173 66.9,162 65,153.6' },
  { muscle: 'calves', points: '68.4,144.9 69.9,152.1 72.9,161.6 73.7,173.7 71.8,177.1 69.9,174.5 68.4,162 66.1,151.7' },
  { muscle: 'calves', points: '30.9,176.4 32.4,176.4 35.4,181.7 32.8,198 30.9,192.3 29.3,178.7' },
  { muscle: 'calves', points: '67.6,176.4 69.5,176.4 71,178.7 69.5,191.9 68,197.6 65.4,182.1' },
]
