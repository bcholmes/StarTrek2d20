import { SimpleColor } from '../common/colour';
import { Star } from '../mapping/table/star';
import { CompanionType, type StarSystem } from '../mapping/table/starSystem';
import { StandardWorldDetails, type World } from '../mapping/table/world';
import { WorldClass } from '../mapping/table/worldClass';
import { tealColour2e } from './colourProvider2e';

const BASE_STAR_X = 35;
const START_X = 75;
export const WORLD_BOTTOM_DIAGRAM_DIMENSIONS = {
  width: 660,
  height: 106,
  midline: 53,
};

export const calculateXCoordinateForBody = (
  body: Star | World,
  starSystem: StarSystem,
) => {
  if (body instanceof Star) {
    if (body === starSystem.companionStar) {
      return BASE_STAR_X + calculateRadius(starSystem.star);
    } else {
      return BASE_STAR_X;
    }
  } else {
    const orbits = starSystem.findAllOrbits();
    return calculateOrbitX(body.orbitalRadius, orbits);
  }
};

export const calculateRadius = (star: Star) => {
  return Math.max(2, Math.sqrt(star.spectralClass?.radius?.midpoint * 125));
};

const calculateOrbitX = (orbitInAus: number, orbits: number[]) => {
  if (orbits?.length) {
    const firstOrbitInAus = orbits[0];
    const firstOrbit = Math.log1p(firstOrbitInAus);
    const lastOrbit = Math.log1p(orbits[orbits.length - 1]);

    return (
      START_X +
      ((WORLD_BOTTOM_DIAGRAM_DIMENSIONS.width - START_X - 30) /
        (lastOrbit - firstOrbit)) *
        (Math.log1p(orbitInAus) - firstOrbit)
    );
  } else {
    return 0;
  }
};

export const starSystemBottomView = (starSystem: StarSystem) => {
  const background =
    '<rect fill="#000000" x="0" y="0" ' +
    'width="' +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.width +
    'px" ' +
    'height="' +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.height +
    'px" />';

  const primaryStarRadius = calculateRadius(starSystem.star);
  const primaryStarOffset = BASE_STAR_X + 1.5 * primaryStarRadius;
  const primaryCoronaRadius = primaryStarRadius + 3;
  const primaryCoronaRStop = primaryStarRadius / primaryCoronaRadius;

  const starColour = starSystem.star.spectralClass.colour.blend(
    new SimpleColor(255, 255, 255),
    0.5,
  );
  const darkerStarColour = starSystem.star.spectralClass.colour.blend(
    new SimpleColor(0, 0, 0),
    0.4,
  );
  const worldColour = tealColour2e.blend(new SimpleColor(255, 255, 255), 0.5);
  const darkerWorldColour = tealColour2e.blend(new SimpleColor(0, 0, 0), 0.2);
  const companionColour = starSystem.companionStar
    ? starSystem.companionStar.spectralClass.colour.blend(
        new SimpleColor(255, 255, 255),
        0.5,
      )
    : null;
  const darkerCompanionColour = starSystem.companionStar
    ? starSystem.companionStar.spectralClass.colour.blend(
        new SimpleColor(0, 0, 0),
        0.5,
      )
    : null;

  let defs =
    `<linearGradient id="primaryStarCoronaLinearGradient">
      <stop
        stop-color="` +
    starSystem.star.spectralClass?.colour?.asHex() +
    `" offset="0" />
      <stop
        stop-color="` +
    starSystem.star.spectralClass?.colour?.asHex() +
    `" offset="` +
    primaryCoronaRStop.toFixed(2) +
    `" />
      <stop
        stop-color="` +
    starSystem.star.spectralClass?.colour?.withAlpha(0)?.asHex() +
    `" offset="1" />
    </linearGradient>
    <linearGradient id="primaryStarLinearGradient">
      <stop stop-color="` +
    starColour.asHex() +
    `" offset="0" />
      <stop stop-color="` +
    darkerStarColour.asHex() +
    `" offset="1" />
    </linearGradient>
    <radialGradient
      id="primaryStarRadialGradient"
      xlink:href="#primaryStarLinearGradient"
      cx="` +
    (BASE_STAR_X - 0.4 * primaryStarRadius) +
    `"
      cy="` +
    (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - 0.4 * primaryStarRadius) +
    `"
      fx="` +
    (BASE_STAR_X - 0.4 * primaryStarRadius) +
    `"
      fy="` +
    (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - 0.4 * primaryStarRadius) +
    `"
      r="` +
    primaryStarRadius +
    `"
      gradientUnits="userSpaceOnUse"
    />
    <radialGradient
      id="primaryStarCoronaRadialGradient"
      xlink:href="#primaryStarCoronaLinearGradient"
      cx="` +
    BASE_STAR_X +
    `"
      cy="` +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
    `"
      fx="` +
    BASE_STAR_X +
    `"
      fy="` +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
    `"
      r="` +
    primaryCoronaRadius +
    `"
      gradientUnits="userSpaceOnUse"
    />`;

  let companionStar = '';
  if (
    starSystem.companionStar &&
    starSystem.companionType === CompanionType.Close
  ) {
    const companionRadius = Math.max(
      2,
      Math.sqrt(
        starSystem.companionStar?.spectralClass?.radius?.midpoint * 125,
      ),
    );

    const coronaR = companionRadius + 3;
    const coronaRStop = companionRadius / coronaR;

    defs +=
      `<linearGradient id="companionStarCoronaLinearGradient">
      <stop
        stop-color="` +
      starSystem.companionStar.spectralClass?.colour?.asHex() +
      `" offset="0" />
      <stop
        stop-color="` +
      starSystem.companionStar.spectralClass?.colour?.asHex() +
      `" offset="` +
      coronaRStop.toFixed(2) +
      `" />
      <stop
        stop-color="` +
      starSystem.companionStar.spectralClass?.colour?.withAlpha(0)?.asHex() +
      `" offset="1" />
    </linearGradient>
    <linearGradient id="companionStarLinearGradient">
      <stop stop-color="` +
      companionColour.asHex() +
      `" offset="0" />
      <stop stop-color="` +
      darkerCompanionColour.asHex() +
      `" offset="1" />
    </linearGradient>` +
      `<radialGradient id="companionStarRadialGradient"
        xlink:href="#companionStarLinearGradient"
        cx="` +
      (BASE_STAR_X + primaryStarRadius - 0.4 * companionRadius) +
      `" cy="` +
      (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - 0.4 * companionRadius) +
      `" fx="` +
      (BASE_STAR_X + primaryStarRadius - 0.4 * companionRadius) +
      `" fy="` +
      (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - 0.4 * companionRadius) +
      `" r="` +
      companionRadius +
      `" gradientUnits="userSpaceOnUse" />
      <radialGradient
        id="companionStarCoronaRadialGradient"
        xlink:href="#companionStarCoronaLinearGradient"
        cx="` +
      (BASE_STAR_X + primaryStarRadius) +
      `"
        cy="` +
      WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
      `"
        fx="` +
      (BASE_STAR_X + primaryStarRadius) +
      `"
        fy="` +
      WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
      `"
        r="` +
      coronaR +
      `"
        gradientUnits="userSpaceOnUse" />`;

    companionStar =
      `<circle cx="` +
      calculateXCoordinateForBody(starSystem.companionStar, starSystem) +
      `px" cy="` +
      WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
      `px" r="` +
      coronaR +
      `" fill="url(#companionStarCoronaRadialGradient)" />
    <circle cx="` +
      calculateXCoordinateForBody(starSystem.companionStar, starSystem) +
      `px" cy="` +
      WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
      `px" r="` +
      companionRadius +
      `" fill="url(#companionStarRadialGradient)"
      stroke="black"
      strokeWidth="0.3"
    />`;
  }

  let worldGradientDefs =
    `<linearGradient id="worldLinearGradient">
      <stop stop-color="` +
    worldColour.asHex() +
    `" offset="0" />
      <stop stop-color="` +
    darkerWorldColour.asHex() +
    `" offset="1" />
    </linearGradient>`;

  const orbits = starSystem.findAllOrbits();

  let maxWorldDiameter = 50000;
  starSystem.worlds
    ?.filter((w) => w.diameter != null)
    ?.forEach(
      (w) => (maxWorldDiameter = Math.max(w.diameter, maxWorldDiameter)),
    );
  let smallWorldDiameter = 5000;
  starSystem.worlds
    ?.filter((w) => w.diameter != null)
    ?.forEach(
      (w) => (smallWorldDiameter = Math.min(w.diameter, smallWorldDiameter)),
    );
  const factor =
    18 / Math.sqrt(maxWorldDiameter / 1000 - smallWorldDiameter / 1000);

  const worlds = starSystem.worlds?.map((w, i) => {
    const r = Math.max(
      2,
      w.diameter == null
        ? 10
        : Math.sqrt(w.diameter / 2000 - smallWorldDiameter / 2000) * factor,
    );
    const orbitalX = calculateOrbitX(w.orbitalRadius, orbits);

    const prevOrbitalX =
      i === 0
        ? 0
        : calculateOrbitX(starSystem.worlds[i - 1].orbitalRadius, orbits) + 2;
    const auWidth = orbitalX - 2 - prevOrbitalX;

    let axis = '';
    if (w.worldDetails instanceof StandardWorldDetails) {
      const details = w.worldDetails as StandardWorldDetails;
      axis =
        `<path
            d="M ` +
        orbitalX.toFixed(4) +
        ',' +
        (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - r - 4).toFixed(4) +
        ' L ' +
        orbitalX.toFixed(4) +
        ',' +
        (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - r - 1).toFixed(2) +
        ' M ' +
        orbitalX.toFixed(2) +
        ',' +
        (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline + r + 1).toFixed(2) +
        ' L ' +
        orbitalX.toFixed(2) +
        ',' +
        (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline + r + 4).toFixed(2) +
        `" stroke="white"
          stroke-width="0.3"
          transform="rotate('` +
        details.axialTilt +
        ',' +
        orbitalX.toFixed(2) +
        ',' +
        WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
        ')" />';
    }

    const id = w.orbit;

    return (
      '<g>' +
      axis +
      '<circle cx="' +
      orbitalX +
      '" cy="' +
      WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
      '" r="' +
      r +
      '" fill="url(#worldRadialGradient' +
      id +
      ')" /></g>'
    );
  });

  worldGradientDefs += starSystem.worlds
    ?.filter((w) => w.worldClass.id !== WorldClass.AsteroidBelt)
    ?.map((w, i) => {
      const r = Math.max(
        2,
        w.diameter == null
          ? 10
          : Math.sqrt(w.diameter / 2000 - smallWorldDiameter / 2000) * factor,
      );
      const orbitalX = calculateOrbitX(w.orbitalRadius, orbits);

      const id = w.orbit;

      return (
        `<radialGradient
          id="worldRadialGradient` +
        id +
        `"
          xlink:href="#worldLinearGradient"
          cx="` +
        (orbitalX - 0.4 * r) +
        `"
          cy="` +
        (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - 0.4 * r) +
        `"
          fx="` +
        (orbitalX - 0.4 * r) +
        `"
          fy="` +
        (WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline - 0.4 * r) +
        `"
          r="` +
        r +
        `"
          gradientUnits="userSpaceOnUse"
        />`
      );
    })
    .join('');
  const primaryStar =
    `<circle cx="` +
    BASE_STAR_X +
    `px" cy="` +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
    `px" r="` +
    primaryCoronaRadius +
    `" fill="url(#primaryStarCoronaRadialGradient)" />
    <circle cx="` +
    BASE_STAR_X +
    `px" cy="` +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.midline +
    `px" r="` +
    primaryStarRadius +
    `" fill="url(#primaryStarRadialGradient)"
      stroke="black"
      strokeWidth="0.3"
    />`;

  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    `<svg viewBox="0 0 ` +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.width +
    ' ' +
    WORLD_BOTTOM_DIAGRAM_DIMENSIONS.height +
    `" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <title>Token</title><defs>` +
    defs +
    worldGradientDefs +
    `</defs>
    <g>` +
    background +
    primaryStar +
    companionStar +
    worlds.join('\n') +
    `</g></svg>`
  );
};
