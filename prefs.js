'use strict';

// extension evpn-assistant - prefs.js
// JavaScript GNOME extension for ExpressVPN Shell Control.
//
// @author Stuart J Gilmour
// @copyright Copyright 2026, Stuart J Gilmour
//
// Reference Material:
// https://gjs.guide/extensions/development/preferences.html
// https://gnome.pages.gitlab.gnome.org/libadwaita/doc/main/index.html
//
// SPDX-License-Identifier: MIT

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';

import {
    ExtensionPreferences,
    gettext as _,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {SettingsPage} from './preferences/settingsPage.js';

// ---------------------------------------------------------------------
// EVPN Assistant Preferences
// ---------------------------------------------------------------------

export default class EvpnAssistantPreferences
    extends ExtensionPreferences {

    // -----------------------------------------------------------------
    // Initialise preferences
    // -----------------------------------------------------------------

    constructor(metadata) {
        super(metadata);

        console.debug(
            `Initializing ${this.metadata.name} Preferences`
        );
    }

    // -----------------------------------------------------------------
    // Build preferences window
    // -----------------------------------------------------------------

    fillPreferencesWindow(window) {
        console.debug('Inside fillPreferencesWindow');

        // Obtain the extension's GSettings instance.
        const settings = this.getSettings();

        // Read the preferred window dimensions.
        const prefsWidth = settings.get_int('prefs-default-width');
        const prefsHeight = settings.get_int('prefs-default-height');

        // Configure the preferences window.
        window.set_default_size(prefsWidth, prefsHeight);
        window.set_search_enabled(true);

        // Create and add the settings page.
        const settingsPage = new SettingsPage(
            settings,
            this.metadata,
            this.path
        );

        window.add(settingsPage);

        // Remember the window dimensions when it closes.
        window.connect('close-request', () => {
            const currentWidth = window.get_width();
            const currentHeight = window.get_height();

            // Only save valid, allocated dimensions.
            if (currentWidth > 0 && currentHeight > 0) {
                if (
                    currentWidth !== prefsWidth ||
                    currentHeight !== prefsHeight
                ) {
                    settings.set_int(
                        'prefs-default-width',
                        currentWidth
                    );

                    settings.set_int(
                        'prefs-default-height',
                        currentHeight
                    );
                }
            }

            // Allow GTK to handle the normal close operation.
            return false;
        });
    }
}