import { VideoDetails } from '@otchy/home-tube-api/dist/types';
import React, { useRef, useEffect, useState } from 'react';
import styled from 'styled-components';
import { DangerAlert } from '../common/alert';
import { PrimaryBadge, SecondaryBadge } from '../common/badges';
import { SecondaryButton, SubmitButton } from '../common/buttons';
import { FluidImg } from '../common/image';
import { Container, HalfWidthCol, Row } from '../common/layouts';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '../common/modal';
import { RightArrowSvg } from '../images/RightArrowSvg';
import { useApi } from '../providers/ApiProvider';
import { useI18n } from '../providers/I18nProvider';

const ImageHolder = styled.div`
    position: relative;

    & .badge {
        position: absolute;
        left: 0;
        top: 0;
    }
`;

const ArrowHolder = styled.div`
    position: absolute;
    left: 50%;
    top: 50%;
    width: 32px;
    height: 32px;
    margin: 0;
    padding: 0;
    background-color: rgb(var(--bs-primary-rgb));
    border-radius: 50%;
    border: solid 6px #fff;
    transform: translate(-50%, -50%);
    box-sizing: content-box;
`;

const RightArrowIcon = styled(RightArrowSvg)`
    width: 24px;
    height: 24px;
    margin: 4px;
`;

const takeSnapshot = (video: HTMLVideoElement, canvas: HTMLCanvasElement, image: HTMLImageElement) => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
        return;
    }
    context.drawImage(video, 0, 0);
    image.setAttribute('src', canvas.toDataURL());
};

type Props = {
    show: boolean;
    setShow: (show: boolean) => void;
    details: VideoDetails;
    video: HTMLVideoElement | null;
};

const SnapshotPreview: React.FC<Props> = ({ show, setShow, details, video }) => {
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [failed, setFailed] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    const { t } = useI18n();
    const api = useApi();
    const [snapshotUrl, setSnapshotUrl] = useState<string>(api.getSnapshotUrl(details.key));
    useEffect(() => {
        let count = 0;
        const drawCanvas = () => {
            if (!show || !video) {
                return;
            }
            const image = imageRef.current;
            const canvas = canvasRef.current;
            if (!canvas || !image) {
                count++;
                if (count > 10) {
                    throw new Error("Can't load canvas.");
                }
                setTimeout(drawCanvas, 10);
                return;
            }
            takeSnapshot(video, canvas, image);
        };
        drawCanvas();
    }, [show, video]);
    const onHide = () => {
        setFailed(false);
        setShow(false);
    };
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onHide();
            }
        };
        if (show) {
            document.addEventListener('keydown', onKeyDown);
        }
        return () => {
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [show]);
    const onUpdate = async () => {
        const replacement = imageRef.current?.getAttribute('src');
        if (submitting) {
            return;
        }
        if (!replacement) {
            setFailed(true);
            return;
        }
        setSubmitting(true);
        setFailed(false);
        try {
            await api.postSnapshot(details.key, replacement);
            setSnapshotUrl(replacement);
            onHide();
        } catch {
            setFailed(true);
        } finally {
            setSubmitting(false);
        }
    };
    if (!video) {
        return null;
    }
    return (
        <Modal show={show} onHide={onHide} size="xl">
            <ModalHeader closeButton>{t('Snapshot preview')}</ModalHeader>
            <ModalBody>
                <canvas ref={canvasRef} className="d-none" />
                <div>{t('Are you sure to update the snapshot representing this video with following image?')}</div>
                <Container className="mt-2">
                    <Row style={{ position: 'relative' }}>
                        <HalfWidthCol className="px-1">
                            <ImageHolder>
                                <FluidImg rounded src={snapshotUrl} />
                                <SecondaryBadge className="m-1">{t('Current', { context: 'snapshot' })}</SecondaryBadge>
                            </ImageHolder>
                        </HalfWidthCol>
                        <HalfWidthCol className="px-1">
                            <ImageHolder>
                                <FluidImg rounded ref={imageRef} />
                                <PrimaryBadge className="m-1">{t('Replacement', { context: 'snapshot' })}</PrimaryBadge>
                            </ImageHolder>
                        </HalfWidthCol>
                        <ArrowHolder>
                            <RightArrowIcon />
                        </ArrowHolder>
                    </Row>
                </Container>
                {failed && (
                    <DangerAlert role="alert" className="mt-3 mb-0">
                        {t('Failed to update.')}
                    </DangerAlert>
                )}
            </ModalBody>
            <ModalFooter>
                <SecondaryButton onClick={onHide}>{t('Cancel')}</SecondaryButton>
                <SubmitButton submitting={submitting} onClick={onUpdate}>
                    {t('Update')}
                </SubmitButton>
            </ModalFooter>
        </Modal>
    );
};

export default SnapshotPreview;
