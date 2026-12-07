const MAX_CYCLES = 16;

function sameModel(left, right) {
  return left?.providerID === right.providerID && left.modelID === right.modelID;
}

// Only synchronous, local command dispatch is supported.
export function switchKeepingModel({ current, canDispatch, dispatch, setVariant }) {
  try {
    const selectionBeforeSwitch = current();
    if (!selectionBeforeSwitch?.providerID || !selectionBeforeSwitch.modelID) return { status: 'no-model' };
    const { providerID, modelID, variant } = selectionBeforeSwitch;
    const captured = { providerID, modelID };
    if (!canDispatch('agent.cycle')) return { status: 'agent-unavailable' };
    dispatch('agent.cycle');

    let selection = current();
    const seen = new Set();
    for (let count = 0; !sameModel(selection, captured); count += 1) {
      if (!selection?.providerID || !selection.modelID || count === MAX_CYCLES) return { status: 'failed' };
      const key = JSON.stringify([selection.providerID, selection.modelID]);
      if (seen.has(key)) return { status: 'failed' };
      seen.add(key);
      dispatch('model.cycle_recent');
      selection = current();
    }

    if (selection.variant !== variant) {
      if (setVariant(variant) !== true) return { status: 'failed' };
      selection = current();
      if (!sameModel(selection, captured) || selection.variant !== variant) return { status: 'failed' };
    }
    return { status: 'restored' };
  } catch {
    return { status: 'failed' };
  }
}
