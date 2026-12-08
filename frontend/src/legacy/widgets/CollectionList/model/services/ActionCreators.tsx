import axios from 'axios';
import { collectionSlice } from 'widgets/CollectionList/model/slice/CollectionSlice';
import { AppDispatch } from 'app/providers/StoreProvider/config/store';

export const fetchLibrary = () => async (dispatch: AppDispatch) => {
  try {
    const response = await axios.get('/api/imls/v2/explore-oer-exchange/');
    dispatch(collectionSlice.actions.libraryFetching(response.data));
  } catch (e) {}
};
