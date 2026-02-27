/**
 * Jest Setup File
 * Global test configuration and mocks
 */

// Mock window.crypto for Node environment
global.crypto = {
  getRandomValues: (arr) => {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
    return arr;
  },
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).substr(2, 9),
  subtle: {
    generateKey: jest.fn(),
    exportKey: jest.fn(),
    digest: jest.fn(),
    sign: jest.fn(),
    verify: jest.fn(),
    importKey: jest.fn()
  }
};

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
global.localStorage = localStorageMock;

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
global.sessionStorage = sessionStorageMock;

// Mock navigator
Object.defineProperty(global, 'navigator', {
  value: {
    userAgent: 'jest-test',
    onLine: true,
    serviceWorker: {
      register: jest.fn().mockResolvedValue({ scope: '/' })
    }
  },
  writable: true
});

// Mock window.location
Object.defineProperty(global, 'location', {
  value: {
    href: 'https://localhost:3000',
    origin: 'https://localhost:3000',
    reload: jest.fn()
  },
  writable: true
});

// Mock alert/confirm
global.alert = jest.fn();
global.confirm = jest.fn().mockReturnValue(true);

// Mock console methods in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// Silence React 18 console warnings
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (/Warning.*not wrapped in act/.test(args[0])) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});
