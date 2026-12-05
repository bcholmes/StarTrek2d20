import { D20 } from '../../common/die';
import type { TableRoll } from '../../common/tableRoll';
import { Source } from '../../helpers/sources';
import { hasSource } from '../../state/contextFunctions';
import type { GenerationSettings } from '../generationSettings';
import { SpaceRegion } from '../spaceRegion';
import { AlienNameGenerator } from '../util/alienNameGenerator';
import { generatePlanetName } from '../util/planetNameGenerator';
import { addNoiseToValue } from './noise';
import type { Orbit } from './orbit';
import { planetaryFeaturesOfInterest } from './planetaryFeature';
import { isolatedColonyFeaturesOfInterest } from './planetaryFeaturesTable';
import type { StarSystem } from './starSystem';
import { World } from './world';
import { WorldClass, worldClasses, type WorldClassModel } from './worldClass';
import {
  innerWorldShackletonExpanseTable,
  outerWorldExplorationGuideTable,
  outerWorldShackletonExpanseTable,
  primaryWorldExplorationGuideTable,
  primaryWorldShackletonExpanseTable,
} from './worldClassTable';

class GeneralPlanetaryType {
  worldClass: WorldClassModel;
  notes?: string;

  constructor(worldClass: WorldClassModel, notes?: string) {
    this.worldClass = worldClass;
    this.notes = notes;
  }
}

export class WorldGenerator {
  private planetaryDetails = (roll: number) => {
    switch (roll) {
      case 1:
        return 'Opaque or partially opaque atmosphere (fog, smoke, opaque gasses, swarms of air-plankton)';
      case 2:
        return 'Perpetual darkness';
      case 3:
        return 'Perpetual dim light';
      case 4:
        return 'Many huge animals (anywhere from the size of a large dinosaur to the size of a large starship)';
      case 5:
        return 'Most animals (and perhaps also plants) are well camouflaged and difficult to notice';
      case 6:
        return 'The air is filled with floating and flying creatures of all sizes';
      case 7:
      case 8:
      case 9:
        return 'Earth-like vegetation and animals';
      case 10:
      case 11:
      case 12:
        return 'Most life-forms are unusually colored (blue, purple, bright red, monochromatic...)';
      case 13:
      case 14:
        return 'Most life-forms have more or fewer than 4 limbs, perhaps 3, maybe 6, 8 or even more';
      case 15:
      case 16:
        return 'Gelid or blobby life-forms';
      case 17:
      case 18:
        return 'Animate plants, sessile animals, or no distinction between plants and animals';
      case 19:
      case 20:
      default:
        return 'Crystalline life-forms';
    }
  };

  // from the Core rulebook, p. 307
  private generalPlanetaryType: { [roll: number]: GeneralPlanetaryType } = {
    2: new GeneralPlanetaryType(
      worldClasses[WorldClass.ArtificialPlanet],
      'Non-obvious',
    ),
    3: new GeneralPlanetaryType(
      worldClasses[WorldClass.ArtificialPlanet],
      'Non-obvious',
    ),
    4: new GeneralPlanetaryType(
      worldClasses[WorldClass.ArtificialPlanet],
      'Non-obvious',
    ),
    5: new GeneralPlanetaryType(
      worldClasses[WorldClass.ArtificialPlanet],
      'Non-obvious',
    ),
    6: new GeneralPlanetaryType(worldClasses[WorldClass.D]),
    7: new GeneralPlanetaryType(worldClasses[WorldClass.D]),
    8: new GeneralPlanetaryType(worldClasses[WorldClass.D]),
    9: new GeneralPlanetaryType(worldClasses[WorldClass.H]),
    10: new GeneralPlanetaryType(worldClasses[WorldClass.H]),
    11: new GeneralPlanetaryType(
      worldClasses[WorldClass.L],
      'Land life has not yet evolved',
    ),
    12: new GeneralPlanetaryType(
      worldClasses[WorldClass.L],
      'Land life has not yet evolved',
    ),
    13: new GeneralPlanetaryType(
      worldClasses[WorldClass.L],
      'Land life has not yet evolved',
    ),
    14: new GeneralPlanetaryType(
      worldClasses[WorldClass.O],
      'Water world with only small islands',
    ),
    15: new GeneralPlanetaryType(
      worldClasses[WorldClass.O],
      'Water world with only small islands',
    ),
    16: new GeneralPlanetaryType(
      worldClasses[WorldClass.O],
      'Water world with only small islands',
    ),
    17: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Verdant jungle world',
    ),
    18: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Verdant jungle world',
    ),
    19: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Verdant jungle world',
    ),
    20: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Temperate world — like Earth',
    ),
    21: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Temperate world — like Earth',
    ),
    22: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Temperate world — like Earth',
    ),
    23: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Dry hot world — like Vulcan',
    ),
    24: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Dry hot world — like Vulcan',
    ),
    25: new GeneralPlanetaryType(
      worldClasses[WorldClass.M],
      'Dry hot world — like Vulcan',
    ),
    26: new GeneralPlanetaryType(worldClasses[WorldClass.M], 'Ice age world'),
    27: new GeneralPlanetaryType(worldClasses[WorldClass.M], 'Ice age world'),
    28: new GeneralPlanetaryType(worldClasses[WorldClass.M], 'Ice age world'),
    29: new GeneralPlanetaryType(
      worldClasses[WorldClass.L],
      'Marginally habitable world',
    ),
    30: new GeneralPlanetaryType(
      worldClasses[WorldClass.L],
      'Marginally habitable world',
    ),
    31: new GeneralPlanetaryType(worldClasses[WorldClass.K], 'Neptune-like'),
    32: new GeneralPlanetaryType(worldClasses[WorldClass.K], 'Mars-like'),
    33: new GeneralPlanetaryType(worldClasses[WorldClass.K], 'Mars-like'),
    34: new GeneralPlanetaryType(worldClasses[WorldClass.Y]),
    35: new GeneralPlanetaryType(worldClasses[WorldClass.Y]),
    36: new GeneralPlanetaryType(
      worldClasses[WorldClass.ArtificialPlanet],
      'Obvious',
    ),
    37: new GeneralPlanetaryType(
      worldClasses[WorldClass.ArtificialPlanet],
      'Obvious',
    ),
    38: new GeneralPlanetaryType(worldClasses[WorldClass.J]),
    39: new GeneralPlanetaryType(worldClasses[WorldClass.J]),
    40: new GeneralPlanetaryType(worldClasses[WorldClass.T]),
  };

  rollWorldType(table: TableRoll<WorldClass>) {
    const worldType = table();
    return worldClasses[worldType];
  }

  createBasicWorld(
    isPrimaryWorld: boolean,
    orbit: Orbit,
    romanNumeral: number,
    settings: GenerationSettings,
    starSystem: StarSystem,
    useCoreTable: boolean = false,
  ): World {
    if (
      settings?.region?.id !== SpaceRegion.ShackletonExpanse &&
      (isPrimaryWorld ||
        useCoreTable ||
        (orbit.radius < starSystem.gardenZoneOuterRadius &&
          orbit.radius >= starSystem.gardenZoneInnerRadius))
    ) {
      const roll = D20.roll() + D20.roll();
      const type =
        isPrimaryWorld && settings.ecosphereWorldClass != null
          ? new GeneralPlanetaryType(worldClasses[settings.ecosphereWorldClass])
          : this.generalPlanetaryType[roll];

      const world = this.createBasicWorldAttributes(
        type.worldClass,
        orbit,
        romanNumeral,
        starSystem,
      );
      if (type.notes) {
        world.notes.push(type.notes);
      }

      if (isPrimaryWorld) {
        this.createWorldFeatures(world);
        world.name = generatePlanetName(world.worldClass.id);
      }

      return world;
    } else {
      let table = innerWorldShackletonExpanseTable;
      if (
        hasSource(Source.ExplorationGuide) &&
        settings?.region?.id !== SpaceRegion.ShackletonExpanse
      ) {
        table = innerWorldShackletonExpanseTable;
        if (isPrimaryWorld) {
          table = primaryWorldExplorationGuideTable;
        } else if (orbit.radius > starSystem.gardenZoneOuterRadius) {
          table = outerWorldExplorationGuideTable;
        } else if (orbit.radius >= starSystem.gardenZoneInnerRadius) {
          table = primaryWorldExplorationGuideTable;
        }
      } else {
        if (isPrimaryWorld) {
          table = primaryWorldShackletonExpanseTable;
        } else if (orbit.radius > starSystem.gardenZoneOuterRadius) {
          table = outerWorldShackletonExpanseTable;
        } else if (orbit.radius >= starSystem.gardenZoneInnerRadius) {
          table = primaryWorldShackletonExpanseTable;
        }
      }

      const worldType =
        settings.ecosphereWorldClass == null || !isPrimaryWorld
          ? this.rollWorldType(table)
          : worldClasses[settings.ecosphereWorldClass];

      const world = this.createBasicWorldAttributes(
        worldType,
        orbit,
        romanNumeral,
        starSystem,
      );
      if (isPrimaryWorld) {
        world.name = AlienNameGenerator.generatePlanetName();
        this.createWorldFeatures(world);
      }
      return world;
    }
  }

  createBasicWorldAttributes(
    worldType: WorldClassModel,
    orbit: Orbit,
    romanNumeral: number,
    starSystem: StarSystem,
  ) {
    const world = new World(
      worldType,
      worldType.id === WorldClass.AsteroidBelt ? undefined : romanNumeral,
    );
    world.orbitalRadius = orbit.radius;
    world.orbitNumber = orbit.index;
    world.orbitalEccentricity = Math.abs(
      addNoiseToValue(this.orbitalEccentricity(), 10),
    );
    world.period = Math.sqrt(
      Math.pow(world.orbitalRadius, 3) / starSystem.star.mass,
    );
    return world;
  }

  private orbitalEccentricity = () => {
    const roll = D20.roll();
    switch (roll) {
      case 1:
      case 2:
      case 3:
      case 4:
      case 5:
      case 6:
      case 7:
      case 8:
      case 9:
      case 10:
        return 0.0;
      case 11:
      case 12:
        return 0.005;
      case 13:
      case 14:
        return 0.01;
      case 15:
      case 16:
        return 0.015;
      case 17:
      case 18:
        return 0.02;
      case 19:
      case 20:
      default:
        switch (D20.roll()) {
          case 1:
          case 2:
          case 3:
          case 4:
            return 0.025;
          case 5:
          case 6:
          case 7:
          case 8:
            return 0.05;
          case 9:
          case 10:
          case 11:
          case 12:
            return 0.1;
          case 13:
          case 14:
          case 15:
          case 16:
            return 0.2;
          case 17:
          case 18:
          case 19:
          case 20:
          default:
            return 0.25;
        }
    }
  };

  createWorldFeatures(world: World) {
    if (!world.worldClass.isGasGiant) {
      if (
        world.worldClass.id === WorldClass.D ||
        world.worldClass.id === WorldClass.Y
      ) {
        const feature = isolatedColonyFeaturesOfInterest();
        world.features.push(feature.localizedDescription);
      } else if (world.worldClass.id === WorldClass.L && D20.roll() < 14) {
        const feature = isolatedColonyFeaturesOfInterest();
        world.features.push(feature.localizedDescription);
      } else {
        world.features.push(planetaryFeaturesOfInterest().localizedDescription);
        const feature2 = planetaryFeaturesOfInterest().localizedDescription;
        if (world.features.indexOf(feature2) < 0) {
          world.features.push(feature2);
        }

        world.features.push(this.planetaryDetails(D20.roll()));
      }
    }
  }
}
