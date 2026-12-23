import {
    AllTags,
    AppConfig,
    AppConfigValidationError,
    Json,
    ServerStatus,
    VideoConverterStatus,
    VideoDetails,
    VideoDocument,
    VideoProperties,
    VideoValues,
} from '@otchy/home-tube-api/dist/types';
import { createSearchParams } from 'react-router-dom';
import { FolderData } from '../types';
import TimeSizeLimitedCache from './TimeSizeLimitedCache';

type Method = 'GET' | 'POST' | 'DELETE';

type FetchOptions = {
    method: Method;
    headers?: { [name: string]: string };
    body?: string;
};

type Params = Record<string, string | string[]>;

type ApiSafeParams = Record<string, string>;

export class VideoPathConflict extends Error {}

export class Api {
    private apiHost;
    private detailsCache;
    constructor(apiHost: string) {
        this.apiHost = apiHost;
        this.detailsCache = new TimeSizeLimitedCache<string, VideoDetails>(1000 * 60 * 10, 128);
    }
    private getApiUrl(apiPath: string, params?: Params): string {
        if (!params) {
            return `${this.apiHost}${apiPath}`;
        }
        const apiSafeParams = Object.entries(params).reduce((map, [name, value]) => {
            if (!value) {
                return map;
            }
            if (Array.isArray(value)) {
                const filteredValue = value.filter((item) => {
                    return item.trim().length > 0;
                });
                if (filteredValue.length > 0) {
                    map[name] = JSON.stringify(filteredValue);
                }
            } else {
                map[name] = value;
            }
            return map;
        }, {} as ApiSafeParams);
        if (Object.keys(apiSafeParams).length === 0) {
            return `${this.apiHost}${apiPath}`;
        }
        const searchParams = createSearchParams(apiSafeParams);
        return `${this.apiHost}${apiPath}?${searchParams}`;
    }
    private call<T>(method: Method, apiPath: string, options: { body?: Json; params?: Params } = {}): Promise<T> {
        const { body, params } = options;
        const apiUrl = this.getApiUrl(apiPath, params);
        const fetchOptions: FetchOptions = { method };
        if (body) {
            fetchOptions.headers = {
                'Content-Type': 'application/json',
            };
            fetchOptions.body = JSON.stringify(body);
        }
        return new Promise((resolve, reject) => {
            fetch(apiUrl, fetchOptions)
                .then((response) => {
                    if (!response.ok) {
                        const reason = `Api "${apiPath}" doesn't return 200.`;
                        console.error(reason, response);
                        if (response.status === 409 && (apiPath === '/move' || apiPath === '/rename')) {
                            reject(new VideoPathConflict(reason));
                        } else {
                            reject(reason);
                        }
                    } else {
                        resolve(response.json());
                    }
                })
                .catch((e) => {
                    const reason = `Api "${apiPath}" failed.`;
                    console.error(reason, e);
                    reject(reason);
                });
        });
    }
    private get<T>(apiPath: string, params?: Record<string, string | string[]>): Promise<T> {
        return this.call('GET', apiPath, { params });
    }
    private post<T>(apiPath: string, body: Json, params?: Record<string, string | string[]>): Promise<T> {
        return this.call('POST', apiPath, { body, params });
    }
    private delete<T>(apiPath: string, params?: Record<string, string | string[]>): Promise<T> {
        return this.call('DELETE', apiPath, { params });
    }
    getAppConfig(): Promise<AppConfig> {
        return this.get<AppConfig>('/appConfig');
    }
    postAppConfig(appConfig: AppConfig): Promise<AppConfig | AppConfigValidationError[]> {
        return this.post<AppConfig>('/appConfig', appConfig);
    }
    getServerStatus(): Promise<ServerStatus> {
        return this.get('/serverStatus');
    }
    search(params?: Record<string, string | string[]>): Promise<Set<VideoDocument>> {
        return this.get<Set<VideoDocument>>('/search', params);
    }
    async getDetails(key: string): Promise<VideoDetails> {
        const cachedDetails = this.detailsCache.get(key);
        if (cachedDetails) {
            return cachedDetails;
        }
        const details = await this.get<VideoDetails>('/details', { key });
        if (details.mp4 !== 'queued' && details.mp4 !== 'processing') {
            this.detailsCache.add(key, details);
        }
        return details;
    }
    getThumbnailsUrl(key: string, minute: string): string {
        return this.getApiUrl('/thumbnails', { key, minute });
    }
    getSnapshotUrl(key: string): string {
        return this.getApiUrl('/snapshot', { key });
    }
    async postSnapshot(key: string, dataURL: string): Promise<void> {
        const saved = await this.post<boolean>('/snapshot', { dataURL }, { key });
        if (saved !== true) {
            throw new Error('Snapshot update was not confirmed.');
        }
    }
    getVideoUrl(key: string): string {
        return this.getApiUrl('/video', { key });
    }
    async postProperties(key: string, properties: VideoProperties): Promise<VideoProperties> {
        const saved = await this.post<VideoProperties>('/properties', properties, { key });
        if (
            (properties.stars !== undefined && saved?.stars !== properties.stars) ||
            (properties.tags !== undefined && JSON.stringify(properties.tags) !== JSON.stringify(saved?.tags))
        ) {
            throw new Error('Property update was not confirmed.');
        }
        this.detailsCache.remove(key);
        return saved;
    }
    async postConvert(key: string, type: string): Promise<{ status: VideoConverterStatus }> {
        this.detailsCache.remove(key);
        const result = await this.post<{ status: VideoConverterStatus }>('/convert', null, { key, type });
        if (!['queued', 'processing', 'available'].includes(result?.status)) {
            throw new Error('Conversion request was not confirmed.');
        }
        return result;
    }
    async deleteConvert(key: string, type: string): Promise<{ status: VideoConverterStatus }> {
        this.detailsCache.remove(key);
        const result = await this.delete<{ status: VideoConverterStatus }>('/convert', { key, type });
        if (result?.status !== 'unavailable') {
            throw new Error('Conversion removal was not confirmed.');
        }
        return result;
    }
    getAllTags(): Promise<AllTags> {
        return this.get<AllTags>('/allTags');
    }
    private async updateVideoPath(endpoint: '/rename' | '/move', key: string, params: Params): Promise<VideoValues> {
        const video = await this.post<VideoValues>(endpoint, {}, { key, ...params });
        // Older servers return HTTP 200 and the original video on a destination conflict.
        if (video?.key === key) throw new VideoPathConflict('Video path did not change.');
        if (typeof video?.key !== 'string' || !video.key.trim()) {
            throw new Error('Video path update was not confirmed.');
        }
        this.detailsCache.remove(key);
        this.detailsCache.remove(video.key);
        return video;
    }
    postRename(key: string, name: string): Promise<VideoValues> {
        return this.updateVideoPath('/rename', key, { name });
    }
    getFolders(): Promise<FolderData[]> {
        return this.get<FolderData[]>('/folders');
    }
    postMove(key: string, dest: string): Promise<VideoValues> {
        return this.updateVideoPath('/move', key, { dest });
    }
}
