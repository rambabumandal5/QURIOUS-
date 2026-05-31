module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // ... your other plugins (like nativewind/babel if using it)
      'react-native-worklets/plugin', // ⚠️ This MUST be the last item in the array
    ],
  };
};