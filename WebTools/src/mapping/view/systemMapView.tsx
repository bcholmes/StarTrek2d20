import React from 'react';
import type { StarSystem } from '../table/starSystem';

export interface ISystemMapViewProperties {
  system: StarSystem;
}

export class SystemMapView extends React.Component<
  ISystemMapViewProperties,
  {}
> {
  static START_X = 90;
  static DISPLAY_WIDTH = 970 - SystemMapView.START_X;

  calculateOrbitX(orbitInAus: number, orbits: number[]) {
    if (orbits?.length) {
      const firstOrbitInAus = orbits[0];
      const firstOrbit = Math.log1p(firstOrbitInAus);
      const lastOrbit = Math.log1p(orbits[orbits.length - 1]);

      return (
        SystemMapView.START_X +
        (SystemMapView.DISPLAY_WIDTH / (lastOrbit - firstOrbit)) *
          (Math.log1p(orbitInAus) - firstOrbit)
      );
    } else {
      return 0;
    }
  }
}
