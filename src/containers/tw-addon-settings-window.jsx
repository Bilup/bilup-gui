import {connect} from 'react-redux';

import {closeAddonSettingsModal} from '../reducers/modals.js';
import AddonSettingsWindow from '../components/tw-addon-settings-window/addon-settings-window.jsx';

const mapDispatchToProps = dispatch => ({
    onClose: () => dispatch(closeAddonSettingsModal())
});

export default connect(
    null,
    mapDispatchToProps
)(AddonSettingsWindow);
