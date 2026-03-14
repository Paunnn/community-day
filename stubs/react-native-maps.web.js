// Web stub for react-native-maps — native module not available on web
const React = require('react');
const { View } = require('react-native');

function MapViewStub({ style, children }) {
  return React.createElement(View, { style }, children);
}

function MarkerStub() { return null; }

MapViewStub.Marker = MarkerStub;

module.exports = MapViewStub;
module.exports.default = MapViewStub;
module.exports.Marker = MarkerStub;
module.exports.PROVIDER_GOOGLE = 'google';
module.exports.PROVIDER_DEFAULT = null;
module.exports.Polyline = function() { return null; };
module.exports.Polygon = function() { return null; };
module.exports.Circle = function() { return null; };
module.exports.Callout = function() { return null; };
