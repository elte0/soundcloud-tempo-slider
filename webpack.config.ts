import * as path from 'path';
import * as webpack from 'webpack';
import CopyPlugin from 'copy-webpack-plugin';

const config = (browser: 'chrome' | 'firefox'): webpack.Configuration => ({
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
        { from: 'content.js', to: 'content.js', noErrorOnMissing: true },
        { from: 'images', to: 'images', noErrorOnMissing: true },
      ],
    }),
  ],
});

export default [config('chrome'), config('firefox')];
