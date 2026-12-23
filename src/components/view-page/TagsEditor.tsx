import React, { useRef, useState } from 'react';
import { DangerAlert } from '../common/alert';
import { PrimaryButton, SecondaryButton, SubmitButton } from '../common/buttons';
import ClickableTag from '../common/ClickableTag';
import { FormTextInput } from '../common/form';
import { HorizontalStack } from '../common/layouts';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '../common/modal';
import { useAllTags } from '../providers/AllTagsProvider';
import { useI18n } from '../providers/I18nProvider';

const { isMacOS, isSafari } = (() => {
    const userAgent = navigator.userAgent.toLowerCase();
    const isMacOS = userAgent.includes('mac os x');
    const isSafari =
        ['edge', 'firefox', 'chrome', 'chromium'].filter((nonSafari) => {
            return userAgent.includes(nonSafari);
        }).length === 0 && userAgent.includes('safari');
    return { isMacOS, isSafari };
})();

type Props = {
    show: boolean;
    setShow: (show: boolean) => void;
    tags: string[] | undefined;
    updateTags: (tags: string[]) => Promise<void>;
};

const TagsEditor: React.FC<Props> = ({ show, setShow, tags: givenTags, updateTags }: Props) => {
    const [tags, setTags] = useState<string[]>(givenTags ?? []);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [failed, setFailed] = useState(false);
    const tagBoxRef = useRef<HTMLInputElement>(null!);
    const { t } = useI18n();
    const { sortedTags } = useAllTags();
    const onHide = () => {
        setFailed(false);
        setShow(false);
    };
    const add = (): void => {
        const tag = tagBoxRef.current.value.trim() ?? '';
        if (tag.length === 0) {
            return;
        }
        const newTags = tag.split(/\s/).filter((newTag) => {
            return !tags.includes(newTag);
        });
        if (newTags.length === 0) {
            tagBoxRef.current.value = '';
            return;
        }
        const updatedTags = [...tags, ...newTags];
        setTags(updatedTags);
        tagBoxRef.current.value = '';
    };
    const onTagBoxKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        // cannot avoid using deprecated `e.keyCode` due to https://qiita.com/ledsun/items/31e43a97413dd3c8e38e
        if (e.keyCode === 13) {
            if ((isMacOS && e.metaKey) || (!isMacOS && e.ctrlKey)) {
                onSubmit();
            } else if (!isSafari) {
                // Disabled for Safari because there is no way to distinguish it with selecting an item in the datalist
                add();
            }
            return;
        }
    };
    const removeTag = (tagToRemove: string) => {
        if (submitting) {
            return;
        }
        const updatedTags = tags.filter((tag) => tagToRemove !== tag);
        setTags(updatedTags);
    };
    const onSubmit = async () => {
        if (submitting) {
            return;
        }
        setSubmitting(true);
        setFailed(false);
        try {
            await updateTags(tags);
            onHide();
        } catch {
            setFailed(true);
        } finally {
            setSubmitting(false);
        }
    };
    return (
        <Modal
            show={show}
            onHide={onHide}
            size="lg"
            onShow={() => {
                tagBoxRef.current.focus();
            }}
        >
            <ModalHeader closeButton>{t('Edit tags')}</ModalHeader>
            <ModalBody>
                <HorizontalStack>
                    <FormTextInput list="all-tags" ref={tagBoxRef} disabled={submitting} onKeyDown={onTagBoxKeyDown} />
                    <datalist id="all-tags">
                        {sortedTags
                            .filter((tag) => {
                                return !tags.includes(tag);
                            })
                            .map((tag) => {
                                return <option value={tag} key={`tag-opt-${tag}`} />;
                            })}
                    </datalist>
                    <PrimaryButton className="ms-2" disabled={submitting} onClick={add}>
                        {t('Add')}
                    </PrimaryButton>
                </HorizontalStack>
                <div className="text-muted small">{t('{{shortcut}} to save', { shortcut: `${isMacOS ? '⌘' : 'Ctrl'}+Enter` })}</div>
                <HorizontalStack className="flex-wrap">
                    {tags &&
                        tags.map((tag) => {
                            return <ClickableTag tag={tag} onClick={removeTag} key={`tag-${tag}`} />;
                        })}
                </HorizontalStack>
                {tags && tags.length > 0 && <div className="text-muted small">{t('Click to remove')}</div>}
                {failed && (
                    <DangerAlert role="alert" className="mt-3 mb-0">
                        {t('Failed to update.')}
                    </DangerAlert>
                )}
            </ModalBody>
            <ModalFooter>
                <SecondaryButton onClick={onHide}>{t('Cancel')}</SecondaryButton>
                <SubmitButton submitting={submitting} onClick={onSubmit}>
                    {t('Save tags')}
                </SubmitButton>
            </ModalFooter>
        </Modal>
    );
};

export default TagsEditor;
