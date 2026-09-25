import React from 'react';
import ReactDOM from 'react-dom/client';

const App = () =>
  React.createElement(
    'main',
    null,
    React.createElement('h1', null, 'Staff Dashboard'),
    React.createElement('p', null, 'Kitchen, counter, and floor operations')
  );

ReactDOM.createRoot(document.getElementById('root')).render(
  React.createElement(React.StrictMode, null, React.createElement(App))
);
