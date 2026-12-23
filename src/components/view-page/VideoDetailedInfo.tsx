import { VideoConverterStatus, VideoDetails } from '@otchy/home-tube-api/dist/types';
import Tree from 'rc-tree';
import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import 'rc-tree/assets/index.css';
import { VideoViewMode, FolderData, TreeNode } from '../../types';
import { VideoPathConflict } from '../../utils/Api';
import { formatFileSize, formatTime } from '../../utils/StringUtils';
import { DangerAlert } from '../common/alert';
import { Badge, BadgeVariant } from '../common/badges';
import { PrimaryButton, SecondaryButton, LinkButton } from '../common/buttons';
import Confirm from '../common/Confirm';
import { Col, Container, Row } from '../common/layouts';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '../common/modal';
import { useApi } from '../providers/ApiProvider';
import { useI18n } from '../providers/I18nProvider';
import { useToast } from '../providers/ToastsProvider';

const DataList = styled.dl.attrs({ className: 'mb-0' })``;

type MoveState = 'idle' | 'moving' | 'conflict' | 'failed' | { newKey: string };

type Props = {
    details: VideoDetails;
    mode: VideoViewMode;
};

const VideoDetailedInfo: React.FC<Props> = ({ details, mode }: Props) => {
    const { key, vcodec, acodec, fileSize, mtime, mp4: givenMp4 } = details;
    const [mp4, setMp4] = useState<VideoConverterStatus>(givenMp4 ?? 'unavailable');
    const [showMp4Confirm, setShowMp4Confirm] = useState<boolean>(false);
    const [showMp4RemovalConfirm, setShowMp4RemovalConfirm] = useState<boolean>(false);
    const [showMoveFileModal, setShowMoveFileModal] = useState<boolean>(false);
    const [selectedFolder, setSelectedFolder] = useState<string>('');
    const [folderData, setFolderData] = useState<TreeNode[]>([]);
    const [loadingFolders, setLoadingFolders] = useState<boolean>(false);
    const [moveState, setMoveState] = useState<MoveState>('idle');
    const movingFile = moveState === 'moving';
    const newKey = typeof moveState === 'object' ? moveState.newKey : undefined;
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    const transformFolderData = (folders: FolderData[], isRoot = true): TreeNode[] => {
        return folders.map((folder) => ({
            key: folder.path,
            title: isRoot ? folder.path : folder.name,
            children: folder.folders.length > 0 ? transformFolderData(folder.folders, false) : undefined,
        }));
    };

    useEffect(() => {
        if (showMoveFileModal && folderData.length === 0) {
            setLoadingFolders(true);
            api.getFolders()
                .then((folders) => {
                    const transformedData = transformFolderData(folders);
                    setFolderData(transformedData);
                })
                .catch((error) => {
                    console.error('Failed to load folders:', error);
                    setFolderData([]);
                })
                .finally(() => {
                    setLoadingFolders(false);
                });
        }
    }, [showMoveFileModal, folderData.length, api]);

    const handleMoveFile = () => {
        if (!selectedFolder || movingFile) {
            return;
        }

        setMoveState('moving');
        api.postMove(key, selectedFolder)
            .then((video) => setMoveState({ newKey: video.key }))
            .catch((error) => setMoveState(error instanceof VideoPathConflict ? 'conflict' : 'failed'));
    };

    const handleCloseModal = () => {
        if (!movingFile) {
            setShowMoveFileModal(false);
            setSelectedFolder('');
            setMoveState('idle');
        }
    };

    const [mp4Variant, mp4Message, mp4ConvertButton] = (() => {
        switch (mp4) {
            case 'available':
                return [
                    'primary' as BadgeVariant,
                    t('Being ready to play instead of original.'),
                    <PrimaryButton size="sm" onClick={() => setShowMp4RemovalConfirm(true)}>
                        {t('Remove MP4')}
                    </PrimaryButton>,
                ];
            case 'queued':
                return ['warning' as BadgeVariant, t('Waiting for converting to recommended MP4 format.'), null];
            case 'processing':
                return ['warning' as BadgeVariant, t('Processing to convert this video to recommended MP4 format.'), null];
            default:
                return [
                    'secondary' as BadgeVariant,
                    t('Do you want to convert this video to recommended MP4 format?'),
                    <PrimaryButton size="sm" onClick={() => setShowMp4Confirm(true)}>
                        {t('Try MP4')}
                    </PrimaryButton>,
                ];
        }
    })();
    const updateMp4 = async (action: 'convert' | 'remove') => {
        try {
            const result = await (action === 'convert' ? api.postConvert(key, 'mp4') : api.deleteConvert(key, 'mp4'));
            setMp4(result.status);
        } catch {
            toast.addError(t('Recommended MP4'), t('Failed to update.'));
        }
    };

    const isTheater = mode === 'theater';
    return (
        <>
            <Modal show={showMoveFileModal} onHide={handleCloseModal} size="lg">
                <ModalHeader closeButton={!movingFile}>{t('Move file')}</ModalHeader>
                <ModalBody>
                    {newKey ? (
                        <div className="text-center py-4">
                            <div className="text-success mb-3">
                                <i className="bi bi-check-circle-fill fs-1"></i>
                            </div>
                            <h5>{t('File moved successfully!')}</h5>
                            <p className="text-muted">{t('The file has been moved. Current URL is no longer available.')}</p>
                        </div>
                    ) : (
                        <>
                            <p className="mb-1">{t('Select destination folder:')}</p>
                            <p className="text-muted small">{t('Choose a folder on the same filesystem. The storage must support hard links.')}</p>
                            <div className="border rounded p-2" style={{ maxHeight: '300px', overflow: 'auto' }}>
                                {loadingFolders ? (
                                    <div className="text-center py-3">
                                        <div className="spinner-border spinner-border-sm me-2" role="status">
                                            <span className="visually-hidden">{t('Loading...')}</span>
                                        </div>
                                        {t('Loading folders...')}
                                    </div>
                                ) : folderData.length > 0 ? (
                                    <Tree
                                        treeData={folderData}
                                        onSelect={(selectedKeys) => {
                                            setSelectedFolder(String(selectedKeys[0] ?? ''));
                                            if (moveState === 'failed' || moveState === 'conflict') {
                                                setMoveState('idle');
                                            }
                                        }}
                                        showIcon
                                        defaultExpandAll
                                        icon={({ expanded }) => <span className="fs-6">{expanded ? '📂' : '📁'}</span>}
                                    />
                                ) : (
                                    <div className="text-center py-3 text-muted">{t('No folders available')}</div>
                                )}
                            </div>
                            <div className="mt-3 p-2 bg-light rounded">
                                <strong>{t('Selected folder:')}</strong> {selectedFolder || t('None selected')}
                            </div>
                            {(moveState === 'failed' || moveState === 'conflict') && (
                                <DangerAlert role="alert" className="mt-3 mb-0">
                                    {moveState === 'conflict'
                                        ? t('The destination is in use or the video is being processed. Choose a different destination or try again later.')
                                        : t('Failed to update.')}
                                </DangerAlert>
                            )}
                            {movingFile && (
                                <div className="mt-3 p-3 bg-info bg-opacity-10 rounded">
                                    <div className="d-flex align-items-center">
                                        <div className="spinner-border spinner-border-sm me-2" role="status">
                                            <span className="visually-hidden">{t('Moving...')}</span>
                                        </div>
                                        <strong>{t('Moving file...')}</strong>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </ModalBody>
                <ModalFooter>
                    {newKey ? (
                        <>
                            <LinkButton onClick={() => (window.location.href = '/')}>{t('Go to home')}</LinkButton>
                            <PrimaryButton
                                key="open-new-url"
                                onClick={() => {
                                    window.location.replace(`/view?key=${newKey}`);
                                }}
                                autoFocus
                            >
                                {t('Open new URL')}
                            </PrimaryButton>
                        </>
                    ) : (
                        <>
                            <SecondaryButton onClick={handleCloseModal} disabled={movingFile}>
                                {t('Cancel')}
                            </SecondaryButton>
                            <PrimaryButton onClick={handleMoveFile} disabled={!selectedFolder || movingFile}>
                                {movingFile ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2" role="status">
                                            <span className="visually-hidden">{t('Moving...')}</span>
                                        </span>
                                        {t('Moving...')}
                                    </>
                                ) : (
                                    t('Move file')
                                )}
                            </PrimaryButton>
                        </>
                    )}
                </ModalFooter>
            </Modal>
            <Confirm
                show={showMp4Confirm}
                setShow={setShowMp4Confirm}
                title={t('Confirmation')}
                submit={{ variant: 'primary', label: t('Convert to MP4'), onClick: () => updateMp4('convert') }}
            >
                <p>{t("You're about to start converting this video to MP4. Make sure followings.")}</p>
                <ul>
                    <li>
                        {t(
                            "The process will take possibly very long time depending on the performance of the machine you're using. It typically takes more time than the video length."
                        )}
                    </li>
                    <li>{t('The original file will remain as is. The process will make a MP4 format copy.')}</li>
                    <li>{t("You'll be able to check the video conversion status in this page and config page once the process gets started.")}</li>
                    <li>{t("You'll be able to revert it even after the video conversion ends since the original will remain as is.")}</li>
                </ul>
                <p className="mb-0">{t('Are you sure to start converting?')}</p>
            </Confirm>
            <Confirm
                show={showMp4RemovalConfirm}
                setShow={setShowMp4RemovalConfirm}
                title={t('Confirmation')}
                submit={{ variant: 'danger', label: t('Remove MP4'), onClick: () => updateMp4('remove') }}
            >
                <p>{t("You're about to remove the converted MP4. Make sure followings.")}</p>
                <ul>
                    <li>{t('Once you remove the MP4 file, you will see the original video again.')}</li>
                    <li>{t("You can't cancel this operation.")}</li>
                    <li>{t('It takes long time again as you may remember if you want to convert this video to MP4 again.')}</li>
                </ul>
                <p className="mb-0">{t('Are you sure to remove the converted MP4?')}</p>
            </Confirm>
            <div className={`mt-3 mt-lg-${isTheater ? 3 : 0}`}>
                <Container className="p-0">
                    <Row>
                        <Col width={[6, 6, 3, isTheater ? 3 : 12]}>
                            <DataList>
                                <dt>{t('File size')}</dt>
                                <dd>{fileSize ? formatFileSize(fileSize) : '-'}</dd>
                                <dt>{t('Modified timestamp')}</dt>
                                <dd>{mtime ? formatTime(mtime) : '-'}</dd>
                            </DataList>
                        </Col>
                        <Col width={[6, 6, 3, isTheater ? 3 : 12]}>
                            <DataList>
                                <dt>{t('Video codec')}</dt>
                                <dd>{vcodec ?? '-'}</dd>
                                <dt>{t('Audio codec')}</dt>
                                <dd>{acodec ?? '-'}</dd>
                            </DataList>
                        </Col>
                        <Col width={[12, 12, 6, isTheater ? 6 : 12]}>
                            <DataList>
                                <dt>{t('File Control')}</dt>
                                <dd>
                                    <PrimaryButton size="sm" onClick={() => setShowMoveFileModal(true)}>
                                        {t('Move')}
                                    </PrimaryButton>
                                </dd>
                            </DataList>
                        </Col>
                        <Col width={[12, 12, 6, isTheater ? 6 : 12]}>
                            <DataList>
                                <dt>
                                    <Badge variant={mp4Variant}>{t('Recommended MP4')}</Badge>
                                </dt>
                                <dd>{mp4Message}</dd>
                                <dd>{mp4ConvertButton}</dd>
                            </DataList>
                        </Col>
                    </Row>
                </Container>
            </div>
        </>
    );
};

export default VideoDetailedInfo;
