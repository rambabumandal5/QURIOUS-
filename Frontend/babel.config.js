module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Add other plugins here
      'react-native-worklets/plugin', // The worklets plugin must be the last item in the array
    ],
  };
};