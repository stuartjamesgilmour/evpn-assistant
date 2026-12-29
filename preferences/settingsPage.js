'use strict';

// extension evpn-assistant - settingsPage.js
// GNOME Shell 50 preferences page for EVPN Assistant.
//
// Copyright 2026, Stuart J Gilmour.
//
// SPDX-License-Identifier: MIT

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';

import { gettext as _ } from
    'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export const SettingsPage = GObject.registerClass(
    class EvpnAssistantSettingsPage extends Adw.PreferencesPage
    {
        _init(settings, metadata, extensionPath)
        {
            super._init({
                title: _('Settings'),
                icon_name: 'preferences-system-symbolic',
                name: 'GeneralPage',
            });

            this._settings = settings;
            this._metadata = metadata;
            this._extensionPath = extensionPath;

            this._buildHeader();
            this._buildGeneralSettings();
            this._buildEnvironment();
            this._buildLinks();
        }

        // -----------------------------------------------------------------
        // Header
        // -----------------------------------------------------------------

        _buildHeader()
        {
            const group = new Adw.PreferencesGroup();

            const box = new Gtk.Box({
                orientation: Gtk.Orientation.VERTICAL,
                spacing: 6,
                margin_top: 12,
                margin_bottom: 12,
                margin_start: 12,
                margin_end: 12,
                hexpand: true,
            });

            const heading = new Gtk.Label({
                label: '<span size="larger"><b>EVPN Assistant</b></span>',
                use_markup: true,
                margin_bottom: 6,
            });

            const subheading = new Gtk.Label({
                label:
                    '<span size="smaller"><i>' +
                    _('The unofficial GNOME assistant by Stuart J Gilmour') +
                    '</i></span>',
                use_markup: true,
                margin_bottom: 6,
                wrap: true,
            });

            const description = new Gtk.Label({
                label: _(
                    'Allows ExpressVPN to be controlled through the GNOME Shell'
                ),
                wrap: true,
                justify: Gtk.Justification.CENTER,
            });

            box.append(heading);
            box.append(subheading);
            box.append(description);

            group.add(box);
            this.add(group);
        }

        // -----------------------------------------------------------------
        // General settings
        // -----------------------------------------------------------------

        _buildGeneralSettings()
        {
            const group = new Adw.PreferencesGroup({
                title: _('General Settings'),
            });

            // Polling toggle

            const pollingToggleRow = new Adw.SwitchRow({
                title: _('Allow Polling'),
                subtitle: _('Turns VPN status polling on or off'),
            });

            this._settings.bind(
                'polling-on-off-toggle',
                pollingToggleRow,
                'active',
                Gio.SettingsBindFlags.DEFAULT
            );

            group.add(pollingToggleRow);

            // Polling interval

            const pollingAdjustment = new Gtk.Adjustment({
                lower: 10,
                upper: 600,
                step_increment: 1,
                page_increment: 10,
                value: this._settings.get_int('polling-interval'),
            });

            const pollingSpinButton = new Gtk.SpinButton({
                adjustment: pollingAdjustment,
                climb_rate: 1,
                digits: 0,
                numeric: true,
                valign: Gtk.Align.CENTER,
                width_chars: 5,
            });

            const pollingRow = new Adw.ActionRow({
                title: _('Current Polling Interval'),
                subtitle: _(
                    'Interval in seconds for refreshing the VPN status'
                ),
                activatable_widget: pollingSpinButton,
            });

            pollingSpinButton.connect('value-changed', widget =>
            {
                this._settings.set_int(
                    'polling-interval',
                    widget.get_value_as_int()
                );
            });

            // Keep the spin button synchronised with external setting changes.
            this._settings.bind(
                'polling-interval',
                pollingAdjustment,
                'value',
                Gio.SettingsBindFlags.DEFAULT
            );

            pollingRow.add_suffix(pollingSpinButton);
            group.add(pollingRow);

            // Panel position

            const panelPositions = new Gtk.StringList();

            panelPositions.append(_('Center')); // Index 0
            panelPositions.append(_('Right'));  // Index 1
            panelPositions.append(_('Left'));   // Index 2

            const panelPositionRow = new Adw.ComboRow({
                title: _('Position In Panel'),
                subtitle: _(
                    'Where should the extension be positioned on the desktop'
                ),
                model: panelPositions,
            });

            // 1. Map index order to your schema's enum values
            const enumValues = ['center', 'right', 'left'];

            // 2. Set the initial UI state safely from GSettings
            const initialEnum = this._settings.get_enum('position-in-panel');
            panelPositionRow.selected = initialEnum;

            // 3. UI -> Settings: Save to GSettings using set_enum when changed
            panelPositionRow.connect('notify::selected', (widget) =>
            {
                this._settings.set_enum(
                    'position-in-panel',
                    widget.selected
                );
            });

            // 4. Settings -> UI: Watch for changes and update the UI dropdown
            this._settings.connect('changed::position-in-panel', () =>
            {
                const currentEnum = this._settings.get_enum('position-in-panel');
                if (panelPositionRow.selected !== currentEnum)
                {
                    panelPositionRow.selected = currentEnum;
                }
            });

            group.add(panelPositionRow);

            // Logging toggle

            const loggingRow = new Adw.SwitchRow({
                title: _('Allow Logging'),
                subtitle: _(
                    'Turns logging events on or off: ' +
                    '[Evpn Info] | [Evpn Debug] | [Evpn Trace]'
                ),
            });

            loggingRow.set_tooltip_text(
                _(
                    'Capture extension logs using the following command. ' +
                    'The output is written to evpn-assistant.log in your ' +
                    'home directory.'
                ) +
                '\n\n' +
                'journalctl -f /usr/bin/gnome-shell 2>&1 | ' +
                'grep -i Evpn > ~/evpn-assistant.log'
            );

            this._settings.bind(
                'logging-on-off-toggle',
                loggingRow,
                'active',
                Gio.SettingsBindFlags.DEFAULT
            );

            group.add(loggingRow);

            // Custom group icon colour

            group.add(
                this._createColourRow(
                    _('Custom Group Icon Colour'),
                    _(
                        'Customise the fill colour representing the group icons'
                    ),
                    'custom-group-icon-colour'
                )
            );

            // Custom menu text colour

            group.add(
                this._createColourRow(
                    _('Custom Menu Text Colour'),
                    _(
                        'Customise the colour used for menu labels'
                    ),
                    'custom-menu-label-text-colour'
                )
            );

            // Custom additional icons colours

            group.add(
                this._createColourRow(
                    _('Custom the Settings and Disconnect Colour'),
                    _(
                        'Customise the colour of the Settings and Disconnect icons'
                    ),
                    'additional-menu-icon-colour'
                )
            );

            this.add(group);
        }

        // -----------------------------------------------------------------
        // Colour selection
        // -----------------------------------------------------------------

        _createColourRow(title, subtitle, settingsKey)
        {
            const colourDialog = new Gtk.ColorDialog({
                with_alpha: false,
            });

            const colourButton = new Gtk.ColorDialogButton({
                dialog: colourDialog,
                valign: Gtk.Align.CENTER,
            });

            const colourRow = new Adw.ActionRow({
                title,
                subtitle,
                activatable_widget: colourButton,
            });

            const rgba = new Gdk.RGBA();
            const storedColour = this._settings.get_string(settingsKey);

            if (storedColour && rgba.parse(storedColour))
                colourButton.set_rgba(rgba);

            colourButton.connect('notify::rgba', widget =>
            {
                const selectedColour = widget.get_rgba();

                this._settings.set_string(
                    settingsKey,
                    selectedColour.to_string()
                );
            });

            colourRow.add_suffix(colourButton);

            return colourRow;
        }

        // -----------------------------------------------------------------
        // Environment information
        // -----------------------------------------------------------------

        _buildEnvironment()
        {
            const group = new Adw.PreferencesGroup({
                title: _('Environment'),
            });

            const version = this._metadata.version ?? _('unknown');
            const gitVersion = this._metadata['git-version'];

            const versionRow = new Adw.ActionRow({
                title: _('EVPN Assistant Version'),
            });

            versionRow.add_suffix(
                new Gtk.Label({
                    label: String(version),
                    selectable: true,
                    valign: Gtk.Align.CENTER,
                })
            );

            group.add(versionRow);

            if (gitVersion)
            {
                const gitVersionRow = new Adw.ActionRow({
                    title: _('Git Version'),
                });

                gitVersionRow.add_suffix(
                    new Gtk.Label({
                        label: String(gitVersion),
                        selectable: true,
                        valign: Gtk.Align.CENTER,
                    })
                );

                group.add(gitVersionRow);
            }

            // GTK preferences execute in a separate process from GNOME Shell.
            // Query the installed GNOME Shell package version externally
            // only if a reliable supported source is available.
            //
            // Until then, avoid the legacy imports.misc.config API.

            const sessionRow = new Adw.ActionRow({
                title: _('Session Type'),
            });

            sessionRow.add_suffix(
                new Gtk.Label({
                    label: this._getSessionType(),
                    valign: Gtk.Align.CENTER,
                })
            );

            group.add(sessionRow);

            this.add(group);
        }

        _getSessionType()
        {
            // XDG_SESSION_TYPE is normally set by the login session.
            const sessionType = GLib.getenv('XDG_SESSION_TYPE');

            if (sessionType === 'wayland')
                return 'Wayland';

            if (sessionType === 'x11')
                return 'X11';

            return _('Unknown');
        }

        // -----------------------------------------------------------------
        // Donation and GitHub links
        // -----------------------------------------------------------------

        _buildLinks()
        {
            const group = new Adw.PreferencesGroup();

            const donateButton = this._createIconLink(
                'donate.svg',
                _('Donate to EVPN Assistant'),
                'https://www.paypal.com/donate/?hosted_button_id=N8R7KYHP7KQEQ'
            );

            const githubButton = this._createIconLink(
                'github.svg',
                _('View EVPN Assistant on GitHub'),
                this._metadata.url
            );

            const row = new Adw.ActionRow({
                title: _('Support and Project Links'),
            });

            row.add_suffix(donateButton);
            row.add_suffix(githubButton);

            group.add(row);
            this.add(group);
        }

        _createIconLink(filename, accessibleLabel, uri)
        {
            const iconPath = GLib.build_filenamev([
                this._extensionPath,
                'media',
                'icons',
                filename,
            ]);

            const button = new Gtk.LinkButton({
                uri,
                tooltip_text: accessibleLabel,
                valign: Gtk.Align.CENTER,
            });

            const image = Gtk.Image.new_from_file(iconPath);

            image.set_pixel_size(48);

            button.set_child(image);

            return button;
        }
    });