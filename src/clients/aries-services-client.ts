import axios, { isAxiosError } from 'axios';
import _isObject from 'lodash/isObject';
import { apiObjToJsonObj, jsonObjToApiObj } from '../utils/obj-mapper';
import { getLocalStorageItem, KEY_ARIES_API_TOKEN } from '../utils/local-storage';
import { AriesAuthToken } from '~/types/aries-proxy/auth';
import { refreshAuthentication } from '~/proxies/aries-proxy/api/authenticator';
import { isDefined } from '~/types/typeGuards';

let tokenData: AriesAuthToken | null = null;

const ariesServicesClient = axios.create({
  baseURL: import.meta.env.VITE_ARIES_API_HOST,
  headers: { 'Content-Type': 'application/json' },
  // Arrays as repeated keys (statusIds=1&statusIds=2), the format ASP.NET Core [FromQuery] binds.
  paramsSerializer: { indexes: null },
});

ariesServicesClient.interceptors.request.use(
  function (req) {
    if (tokenData === null) tokenData = getLocalStorageItem(KEY_ARIES_API_TOKEN);
    if (tokenData) {
      req.headers.Authorization = `Bearer ${tokenData.access_token}`;
    }
    if (req.data instanceof FormData) {
      // File uploads are sent as they are: with the default JSON content type axios would turn the FormData into JSON and
      // lose the files. Without it the browser writes multipart/form-data with its boundary.
      req.headers.delete('Content-Type');
    } else if (_isObject(req.data)) {
      req.data = jsonObjToApiObj(req.data, ['nameValuePairs']);
    }
    return req;
  },
  function (error) {
    return Promise.reject(error);
  },
);

ariesServicesClient.interceptors.response.use(
  function (resp) {
    // Binary and streamed bodies (responseType 'stream') are read by the caller: mapping them would empty them.
    if (
      resp.headers['content-type'] === 'application/pdf' ||
      resp.data instanceof ArrayBuffer ||
      (typeof ReadableStream !== 'undefined' && resp.data instanceof ReadableStream)
    )
      return resp;
    resp.data = apiObjToJsonObj(resp.data, ['nameValuePairs']);
    return resp;
  },
  function (error) {
    if (!isAxiosError(error) || !error.response) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    if (error.response.status === 401 && isDefined(originalRequest) && !originalRequest.headers['x-retry']) {
      originalRequest.headers['x-retry'] = true;
      if (tokenData === null) tokenData = getLocalStorageItem<AriesAuthToken>(KEY_ARIES_API_TOKEN);

      const refreshToken = tokenData?.refresh_token;
      if (!refreshToken) return Promise.reject(error);

      return refreshAuthentication({ refreshToken }).then((newTokenData) => {
        tokenData = newTokenData;
        originalRequest.headers.Authorization = `Bearer ${tokenData.access_token}`;
        return ariesServicesClient(originalRequest);
      });
    }

    return Promise.reject(error);
  },
);

export default ariesServicesClient;
