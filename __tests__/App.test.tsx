/**
 * @format
 */

import 'react-native';
import React from 'react';
import App from '../App';

// Note: import explicitly to use the types shipped with jest.
import {it} from '@jest/globals';

jest.mock('../src/screens/CameraScreen', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    CameraScreen: () => React.createElement(View, {testID: 'camera-screen'}),
  };
});

// Note: test renderer must be required after react-native.
import renderer from 'react-test-renderer';

it('renders correctly', () => {
  renderer.create(<App />);
});
