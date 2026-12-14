/**
 * @jest-environment jsdom
 */
import React from 'react';
import { act, render } from '@testing-library/react';
import PWASplashScreen from '@/components/PWASplashScreen';
import {
  PWA_SPLASH_ELEMENT_ID,
  PWA_SPLASH_FADE_MS,
  PWA_SPLASH_MIN_MS,
  PWA_SPLASH_SESSION_KEY,
} from '@/lib/constants/pwa-splash';

jest.mock('@/lib/pwa-utils', () => ({
  isStandaloneMode: jest.fn(() => true),
}));

const { isStandaloneMode } = jest.requireMock('@/lib/pwa-utils') as {
  isStandaloneMode: jest.Mock;
};

describe('PWASplashScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    sessionStorage.clear();
    isStandaloneMode.mockReturnValue(true);
    document.body.innerHTML = '';
    const splash = document.createElement('div');
    splash.id = PWA_SPLASH_ELEMENT_ID;
    document.body.appendChild(splash);
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('fades and removes the splash after the hold duration', () => {
    render(<PWASplashScreen />);
    const splash = document.getElementById(PWA_SPLASH_ELEMENT_ID);
    expect(splash).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(PWA_SPLASH_MIN_MS);
    });
    expect(splash?.classList.contains('pwa-splash--hide')).toBe(true);

    act(() => {
      jest.advanceTimersByTime(PWA_SPLASH_FADE_MS);
    });
    expect(document.getElementById(PWA_SPLASH_ELEMENT_ID)).toBeNull();
    expect(sessionStorage.getItem(PWA_SPLASH_SESSION_KEY)).toBe('1');
  });

  it('does nothing when not in standalone mode', () => {
    isStandaloneMode.mockReturnValue(false);
    render(<PWASplashScreen />);

    act(() => {
      jest.advanceTimersByTime(PWA_SPLASH_MIN_MS + PWA_SPLASH_FADE_MS);
    });

    expect(document.getElementById(PWA_SPLASH_ELEMENT_ID)).toBeTruthy();
    expect(sessionStorage.getItem(PWA_SPLASH_SESSION_KEY)).toBeNull();
  });
});
