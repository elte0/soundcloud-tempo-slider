import * as path from 'path';
import * as webpack from 'webpack';
import * as CopyPlugin from 'copy-webpack-plugin';

const config = (browser: 'chrome' | 'firefox'): webpack.Configuration => ({
  mode: 'none',
  optimization: {
    minimize: false,
  },
  entry: {
    page: `./${browser}/page.ts`,
    content: `./${browser}/content.ts`,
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
        { from: 'core/styles/style.css', to: 'style.css' },
        { from: 'core/images', to: 'images', noErrorOnMissing: true },
      ],
    }),
  ],
});

export default [config('chrome'), config('firefox')];
