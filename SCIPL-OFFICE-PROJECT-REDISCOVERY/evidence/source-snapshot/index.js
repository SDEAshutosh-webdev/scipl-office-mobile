import { AppRegistry } from 'react-native';
import * as RNScreens from 'react-native-screens';

if (!RNScreens.compatibilityFlags) {
  RNScreens.compatibilityFlags = {};
}

import App from './src/app/App';

AppRegistry.registerComponent('SCIPLOffice', () => App);
