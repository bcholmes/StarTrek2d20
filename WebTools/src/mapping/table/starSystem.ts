import type { NotableSpatialPhenomenonModel } from './notableSpacialPhenomena';
import type { SectorCoordinates } from './sector';
import type { Star } from './star';
import type { World } from './world';
import { AsteroidBeltDetails, GasGiantDetails } from './world';
import { WorldClass } from './worldClass';

export enum CompanionType {
  Close,
  Distant,
}

export class StarSystem {
  public id: string;
  public star: Star;
  public companionStar?: Star;
  public companionType?: CompanionType;
  public companionOrbitalRadius?: number;
  public worlds: World[] = [];
  public sectorCoordinates: SectorCoordinates;
  public phenomenon: NotableSpatialPhenomenonModel;
  public rootName: string;
  public friendlyName: string;

  constructor(star: Star) {
    this.star = star;
  }

  get isBinary() {
    return this.companionStar != null;
  }

  get name() {
    if (this.friendlyName) {
      return this.friendlyName;
    } else {
      return this.rootName + '-' + this.id;
    }
  }

  get luminosityValue() {
    if (
      this.companionStar != null &&
      this.companionType === CompanionType.Close
    ) {
      return this.star.luminosityValue + this.companionStar.luminosityValue;
    } else {
      return this.star.luminosityValue;
    }
  }

  isInInnerZone(radius: number) {
    return this.gardenZoneInnerRadius < radius;
  }

  isInGardenZone(radius: number) {
    return (
      this.gardenZoneInnerRadius >= radius &&
      this.gardenZoneOuterRadius < radius
    );
  }

  clone() {
    const result = new StarSystem(this.star);
    result.id = this.id;
    result.sectorCoordinates = this.sectorCoordinates;
    result.worlds = this.worlds;
    result.companionStar = this.companionStar;
    result.companionType = this.companionType;
    result.phenomenon = this.phenomenon;
    result.rootName = this.rootName;
    result.friendlyName = this.friendlyName;
    return result;
  }

  get gardenZoneInnerRadius() {
    if (this.star && this.luminosityValue) {
      return Math.sqrt(this.luminosityValue) * 0.72;
    } else {
      return undefined;
    }
  }

  get gardenZoneOuterRadius() {
    if (this.star && this.luminosityValue) {
      return Math.sqrt(this.luminosityValue) * 1.45;
    } else {
      return undefined;
    }
  }

  get gardenZoneIdealRadius() {
    if (this.star && this.luminosityValue) {
      return Math.sqrt(this.luminosityValue);
    } else {
      return undefined;
    }
  }

  get plainText() {
    const worlds = this.worlds.map((w) => w.plainText).join('\n\n');

    return (
      'Star System: ' +
      this.name +
      '\n' +
      'Star: ' +
      this.star.plainText +
      (this.companionStar == null
        ? ''
        : '\nCompanion Star: ' + this.companionStar.plainText) +
      (this.companionType == null
        ? ''
        : '\nCompanion Type: ' + CompanionType[this.companionType]) +
      '\n' +
      worlds
    );
  }

  get worldsAndSatelliteWorlds() {
    const result = [];
    this.worlds.forEach((w) => {
      result.push(w);
      if (w.worldDetails != null && w.worldDetails instanceof GasGiantDetails) {
        const details = w.worldDetails as GasGiantDetails;
        details.ecosphereWorlds.forEach((e) => result.push(e));
      }
    });
    return result;
  }

  findAllOrbits() {
    let orbits = this.worlds?.map((w) => w.orbitalRadius) ?? [];
    if (
      this.worlds?.length &&
      this.worlds[0].worldClass.id === WorldClass.AsteroidBelt
    ) {
      const belt = this.worlds[0];
      if (belt.worldDetails instanceof AsteroidBeltDetails) {
        orbits.push(
          belt.orbitalRadius -
            (belt.worldDetails as AsteroidBeltDetails).depth / 2,
        );
      }
    }
    if (
      this.worlds?.length &&
      this.worlds[this.worlds.length - 1].worldClass.id ===
        WorldClass.AsteroidBelt
    ) {
      const belt = this.worlds[this.worlds.length - 1];
      if (belt.worldDetails instanceof AsteroidBeltDetails) {
        orbits.push(
          belt.orbitalRadius +
            (belt.worldDetails as AsteroidBeltDetails).depth / 2,
        );
      }
    }
    if (this.gardenZoneInnerRadius) {
      orbits.push(this.gardenZoneInnerRadius);
    }
    if (this.gardenZoneOuterRadius) {
      orbits.push(this.gardenZoneOuterRadius);
    }
    orbits = orbits.sort((a, b) => {
      if (a === b) {
        return 0;
      } else {
        return a < b ? -1 : 1;
      }
    });
    return orbits;
  }
}
