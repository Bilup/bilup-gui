import PropTypes from 'prop-types';
import React, {useEffect} from 'react';
import {FormattedMessage} from 'react-intl';
import {Lock} from 'lucide-react';

import styles from './collaboration-transfer-ask.css';

const resourceIsSound = key => String(key).split(':')[0] === 'sound';

const CollaborationTransferAsk = ({asks, raised, onRespond, onTimeout}) => {
    useEffect(() => {
        const timers = asks.map(ask => setTimeout(() => {
            onTimeout(ask.requestId);
        }, Math.max(0, ask.expiresAt - Date.now())));
        return () => timers.forEach(timer => clearTimeout(timer));
    }, [asks, onTimeout]);

    if (!asks || asks.length === 0) return null;
    return (
        <div className={`${styles.banner} ${raised ? styles.raised : ''}`}>
            {asks.map(ask => (
                <div
                    className={styles.request}
                    key={ask.requestId}
                >
                    <Lock size={16} />
                    <span className={styles.text}>
                        {resourceIsSound(ask.key) ? (
                            <FormattedMessage
                                defaultMessage="{username} requests editing rights for this sound"
                                description="Prompt shown to the current sound editor when a member asks to edit"
                                id="tw.collaboration.transferAskSound"
                                values={{username: ask.requesterName || 'Another member'}}
                            />
                        ) : (
                            <FormattedMessage
                                defaultMessage="{username} requests editing rights for this costume"
                                description="Prompt shown to the current costume editor when a member asks to edit"
                                id="tw.collaboration.transferAskCostume"
                                values={{username: ask.requesterName || 'Another member'}}
                            />
                        )}
                    </span>
                    <button
                        className={styles.acceptButton}
                        type="button"
                        // eslint-disable-next-line react/jsx-no-bind
                        onClick={() => onRespond(ask.requestId, true)}
                    >
                        <FormattedMessage
                            defaultMessage="Accept"
                            description="Accept an editing-rights request"
                            id="tw.collaboration.transferAccept"
                        />
                    </button>
                    <button
                        className={styles.rejectButton}
                        type="button"
                        // eslint-disable-next-line react/jsx-no-bind
                        onClick={() => onRespond(ask.requestId, false)}
                    >
                        <FormattedMessage
                            defaultMessage="Reject"
                            description="Reject an editing-rights request"
                            id="tw.collaboration.transferReject"
                        />
                    </button>
                </div>
            ))}
        </div>
    );
};

CollaborationTransferAsk.propTypes = {
    asks: PropTypes.array,
    raised: PropTypes.bool,
    onRespond: PropTypes.func,
    onTimeout: PropTypes.func
};

CollaborationTransferAsk.defaultProps = {
    asks: [],
    raised: false,
    onRespond: () => {},
    onTimeout: () => {}
};

export default CollaborationTransferAsk;
