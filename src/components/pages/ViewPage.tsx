import { Stars, VideoDetails } from '@otchy/home-tube-api/dist/types';
import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import styled from 'styled-components';
import { useSetTitle } from '../../hooks/useSetTitle';
import { VideoViewMode } from '../../types';
import DelayedSpinner from '../common/DelayedSpinner';
import { FullWidthCol, Row, Col } from '../common/layouts';
import { useAllTags } from '../providers/AllTagsProvider';
import { useApi } from '../providers/ApiProvider';
import { useI18n } from '../providers/I18nProvider';
import { useToast } from '../providers/ToastsProvider';
import VideoPlayer from '../video-player/VideoPlayer';
import VideoBasicInfo from '../view-page/VideoBasicInfo';
import VideoDetailedInfo from '../view-page/VideoDetailedInfo';

const VideoPlayerWrapper = styled.div`
    &.theater {
        position: absolute;
        display: flex;
        left: 0;
        background-color: #000;
        width: 100%;
        justify-content: center;
        align-items: center;
    }
`;

const VideoPlayerSpacer = styled.div`
    display: none;
    &.theater {
        display: block;
    }
`;

const ViewPage: React.FC = () => {
    const [mode, setMode] = useState<VideoViewMode>('normal');
    const [details, setDetails] = useState<VideoDetails>();
    const ratingWrites = useRef(Promise.resolve());
    const [searchParams] = useSearchParams();
    const [hasError, setHasError] = useState<boolean>(false);
    const { reload: reloadAllTags } = useAllTags();
    const viewPageRootRef = useRef<HTMLDivElement>(null!);
    const videoPlayerWrapperRef = useRef<HTMLDivElement>(null!);
    const videoPlayerSpacerRef = useRef<HTMLDivElement>(null!);
    const { t } = useI18n();
    const api = useApi();
    const toast = useToast();
    const key = searchParams.get('key');
    useSetTitle(() => {
        if (!key || hasError) {
            return t('Error');
        }
        if (!details) {
            return t('Video loading');
        }
        return details.name;
    }, [key, hasError, details]);

    useEffect(() => {
        if (!key) {
            toast.addError(t('Video page'), t('key parameter is required.'));
        }
    }, [key]);

    if (!key) {
        return null;
    }

    const saveStars = (stars: Stars | null) => {
        // Keep rapid clicks in order, including a retry after a failed write.
        ratingWrites.current = ratingWrites.current.then(async () => {
            try {
                const saved = await api.postProperties(key, { stars });
                setDetails((current) => current && { ...current, stars: saved.stars ?? undefined });
            } catch {
                toast.addError(t('Video page'), t('Failed to update.'));
            }
        });
    };
    const removeStars = () => saveStars(null);
    const updateTags = async (tags: string[]) => {
        const saved = await api.postProperties(key, { tags });
        setDetails((current) => current && { ...current, tags: saved.tags ?? undefined });
        reloadAllTags();
    };

    const calcVideoPlayerHeight = () => {
        const wrapper = videoPlayerWrapperRef.current;
        const video = wrapper?.querySelector('video');
        if (!video) {
            return;
        }
        const page = viewPageRootRef.current;
        const spacer = videoPlayerSpacerRef.current;
        const [videoWidth, videoHeight] = [video.videoWidth, video.videoHeight];
        let theaterViewHeight;
        if (wrapper.classList.contains('theater')) {
            const maxWidth = window.innerWidth;
            const contentHeight = maxWidth * (videoHeight / videoWidth);
            const spaceMinHeight = spacer.getBoundingClientRect().width * (videoHeight / videoWidth);
            const minHeight = Math.min(spaceMinHeight, contentHeight);
            const pageTop = page.getBoundingClientRect().top;
            const buffer = 70;
            const pageMaxHeight = window.innerHeight - pageTop - buffer;
            const maxHeight = Math.min(pageMaxHeight, contentHeight);
            if (maxHeight < spaceMinHeight) {
                theaterViewHeight = `${spaceMinHeight}px`;
            } else if (maxHeight < minHeight) {
                theaterViewHeight = `${maxHeight}px`;
            } else {
                theaterViewHeight = `${Math.max(minHeight, maxHeight)}px`;
            }
        } else {
            theaterViewHeight = 'auto';
        }
        wrapper.style.height = theaterViewHeight;
        spacer.style.height = theaterViewHeight;
    };
    useEffect(() => {
        const timer = window.setTimeout(calcVideoPlayerHeight, 10);
        return () => window.clearTimeout(timer);
    }, [details, mode]);

    useEffect(() => {
        api.getDetails(key)
            .then((details) => {
                setDetails(details);
                if (!details.length) {
                    return;
                }
                // preload thumbnail images
                const maxMin = Math.trunc(details.length / 60);
                for (let min = 0; min <= maxMin; min++) {
                    const src = api.getThumbnailsUrl(key, String(min));
                    const image = new Image();
                    image.setAttribute('src', src);
                }
            })
            .catch(() => {
                toast.addError(t('Video page'), [`${t('No videos found.')}`, `key: ${key}`]);
                setHasError(true);
            });
        reloadAllTags();
        window.addEventListener('resize', calcVideoPlayerHeight);
        return () => {
            window.removeEventListener('resize', calcVideoPlayerHeight);
        };
    }, []);

    if (!details) {
        return (
            <Row className="pt-4">
                <FullWidthCol>{!hasError && <DelayedSpinner />}</FullWidthCol>
            </Row>
        );
    }

    return (
        <Row className={mode === 'theater' ? '' : 'pt-4'} ref={viewPageRootRef}>
            <Col width={[12, 12, 12, mode === 'theater' ? 12 : 9]}>
                <VideoPlayerWrapper className={mode} ref={videoPlayerWrapperRef}>
                    <VideoPlayer details={details} {...{ mode, setMode }} />
                </VideoPlayerWrapper>
                <VideoPlayerSpacer className={mode} ref={videoPlayerSpacerRef} />
                <VideoBasicInfo {...{ details, saveStars, removeStars, updateTags }} />
            </Col>
            <Col width={[12, 12, 12, mode === 'theater' ? 12 : 3]}>
                <VideoDetailedInfo {...{ details, mode, setMode }} />
            </Col>
        </Row>
    );
};

export default ViewPage;
