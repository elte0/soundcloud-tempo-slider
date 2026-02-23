const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

const config = (browser) => ({
  mode: 'production',
  entry: {
    page: `./${browser}/page.ts`,
  },
  output: {
    path: path.resolve(__dirname, 'dist', browser),
    filename: '[name].js',
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
    ],
  },
  resolve: {
    extensions: ['.ts', '.js'],
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        { from: `${browser}/manifest.json`, to: 'manifest.json' },
        { from: 'style.css', to: 'style.css' },
        { from: 'content.js', to: 'content.js' },
        { from: 'images', to: 'images', noErrorOnMissing: true },
      ],
    }),
  ],
});

module.exports = [config('chrome'), config('firefox')];
