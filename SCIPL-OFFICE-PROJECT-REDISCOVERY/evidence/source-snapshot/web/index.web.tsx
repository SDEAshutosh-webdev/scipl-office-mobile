import { AppRegistry } from 'react-native';
import App from '@/app/App';

AppRegistry.registerComponent('SCIPLOffice', () => App);

const rootTag = document.getElementById('root');
if (rootTag) {
  AppRegistry.runApplication('SCIPLOffice', { rootTag });
}
