// src/core/stateMachine.js — Gestion stricte des états : menu | playing | pause | win | gameover

import { GAME_STATES } from '../config.js';

const VALID_STATES = new Set(Object.values(GAME_STATES));

export class StateMachine {
  constructor(initialState = GAME_STATES.MENU) {
    if (!VALID_STATES.has(initialState)) {
      throw new Error(`État initial invalide : ${initialState}`);
    }
    this.current = initialState;
    this.previous = null;
    this.reason = '';
    this._listeners = [];
  }

  is(state) {
    return this.current === state;
  }

  setState(nextState, reason = '') {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Tentative de transition vers un état inconnu : ${nextState}`);
    }
    if (this.current === nextState && reason === this.reason) {
      return;
    }
    this.previous = this.current;
    this.current = nextState;
    this.reason = reason;

    for (const listener of this._listeners) {
      listener(this.current, this.previous, this.reason);
    }
  }

  onChange(callback) {
    this._listeners.push(callback);
  }
}
