/* eslint-disable no-param-reassign */
import { createSlice } from '@reduxjs/toolkit';

interface CollectionState {
    library: { sections: [] };
}

const initialState: CollectionState = {
  library: { sections: [] },
};

export const collectionSlice = createSlice({
  name: 'collections',
  initialState,
  reducers: {
    libraryFetching(state, action) {
      state.library = action.payload;
    },
  },
});

export default collectionSlice.reducer;
