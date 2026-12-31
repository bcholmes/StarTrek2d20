import type { ActionReducerMapBuilder } from '@reduxjs/toolkit';
import {
  Promotion,
  ReputationChangeStep,
  CharacterAdvancementStep,
} from '../../common/character';
import { ModificationType } from '../../modify/model/modificationType';
import { AcclaimOption, ReprimandOption } from '../../helpers/reputation';
import type { SelectedTalent } from '../../common/selectedTalent';
import { CharacterAdvancementChoice } from '../../modify/model/characterAdvancementChoice';
import {
  addCharacterLogEntry,
  addCharacterAwardChange,
  addCharacterReputationRoll,
  modifyCharacterAddAdvancement,
  modifyCharacterRank,
  modifyCharacterReputation,
} from '../characterActions';
import type { CharacterState } from './characterReducerHelpers';
import { withCharacter } from './characterReducerHelpers';

export const registerImprovementReducers = (
  builder: ActionReducerMapBuilder<CharacterState>,
) => {
  builder.addCase(addCharacterLogEntry, (state, action) => {
    return withCharacter(state, action, (temp, action) => {
      if (temp.improvements == null) {
        temp.improvements = [];
      }
      temp.improvements.push(action.payload.logEntry);
    });
  });
  builder.addCase(modifyCharacterRank, (state, action) => {
    return withCharacter(state, action, (temp, action) => {
      if (temp.improvements == null) {
        temp.improvements = [];
      }
      temp.improvements.push(
        new Promotion(action.payload.rank, action.payload.type),
      );
    });
  });
  builder.addCase(modifyCharacterReputation, (state, action) => {
    return withCharacter(state, action, (temp, action) => {
      if (temp.improvements == null) {
        temp.improvements = [];
      }
      temp.improvements.push(new ReputationChangeStep(action.payload.delta));
    });
  });
  builder.addCase(addCharacterAwardChange, (state, action) => {
    return withCharacter(state, action, (temp, action) => {
      if (temp.improvements == null) {
        temp.improvements = [];
      }
      temp.improvements.push(action.payload.change.copy());
    });
  });
  builder.addCase(addCharacterReputationRoll, (state, action) => {
    return withCharacter(state, action, (temp, action) => {
      if (temp.improvements == null) {
        temp.improvements = [];
      }
      const roll = action.payload.roll.copy();
      temp.improvements.push(roll);
      // Rank changes bought with Acclaim or Reprimands are recorded as normal
      // promotions and demotions, so rank history and sheets pick them up.
      roll.spends.forEach((s) => {
        if (s.rank == null) {
          return;
        } else if (
          s.is('acclaim', AcclaimOption.Promotion) ||
          s.is('acclaim', AcclaimOption.Elevation)
        ) {
          temp.improvements.push(
            new Promotion(s.rank, ModificationType.Promotion),
          );
        } else if (s.is('reprimand', ReprimandOption.Demotion)) {
          temp.improvements.push(
            new Promotion(s.rank, ModificationType.Demotion),
          );
        }
      });
    });
  });
  builder.addCase(modifyCharacterAddAdvancement, (state, action) => {
    return withCharacter(state, action, (temp, action) => {
      if (temp.improvements == null) {
        temp.improvements = [];
      }
      const improvement = new CharacterAdvancementStep();
      improvement.choice = action.payload.type;
      if (action.payload.type === CharacterAdvancementChoice.Talent) {
        improvement.value = (action.payload.value as SelectedTalent).copy();
        if (action.payload.remove != null) {
          improvement.removeValue = (
            action.payload.remove as SelectedTalent
          ).copy();
        }
        temp.improvements.push(improvement);
      } else {
        improvement.value = action.payload.value;
        if (action.payload.remove != null) {
          improvement.removeValue = action.payload.remove;
        }
        temp.improvements.push(improvement);
      }
      improvement.log = action.payload.logEntry?.id;
      improvement.logCallback = action.payload.logEntryCallback?.id;
    });
  });
};
