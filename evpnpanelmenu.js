'use strict';

//
//  extension evpn-assistant - evpnpanelmenu.js
//  JavaScript Gnome extension for ExpressVPN Shell Control.
//
//  @author Stuart J Gilmour
//  @copyright Copyright 2026, Stuart J Gilmour.
//

//
// @license
// The MIT License (MIT)
// 
// Copyright 2026, Stuart J Gilmour
// 
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// 
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
// 
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.
//

import GObject from 'gi://GObject';
import St from 'gi://St';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as Utils from './utils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const IconSizeX = 28;
const IconSizeY = 28;

const EvpnAssistantMenuPosition = { CENTER: 0, RIGHT: 1, LEFT: 2 };

// 
// EvpnAssistPanelMenu class. Provides widget with menu items.
// 
// @class EvpnAssistPanelMenu
// @constructor
// @return {Object} menu widget instance
// 
export const EvpnAssistPanelMenu = GObject.registerClass(
    {
        GTypeName: 'EvpnAssistPanelMenu',
        Properties:
        {
            "iconFile": GObject.ParamSpec.string("iconFile", "iconFile", "iconFile", GObject.ParamFlags.READWRITE, null),
        },
    },
    class EvpnAssistPanelMenu extends PanelMenu.Button 
    {
        _init(params, metadata, mainDir, settings, preferences) 
        {
            // Store the settings object
            this._settings = settings;

            // Store the main directory
            this._mainDir = mainDir;

            // Store the metadata
            this._metadata = metadata;

            // Store the preferences function
            this._preferences = preferences;

            // Polling defaults to every 10 seconds
            this._pollingInterval = 60;
            this._pollHandle = -1;
            this._indicatorPosition = EvpnAssistantMenuPosition.CENTER;
            this._indicatorPositionBackUp = -1;

            super._init(0.0, this._metadata.name, false);

            const fullIconPath = `${this._mainDir.get_path()}/media/icons/evpnnotconnected.svg`;
            Utils.logDebug(`Loading panel icon from: ${fullIconPath}`);

            this._panelIcon = new St.Icon({
                gicon: Gio.icon_new_for_string(`${this._mainDir.get_path()}/media/icons/evpnnotconnected.svg`),
                style_class: 'system-status-icon',
            });

            this.add_child(this._panelIcon);

            this.setPositionInPanel();

            Main.panel.menuManager.addMenu(this.menu);
        }

        // 
        // Read icon from file store and return icon.
        // 
        // @method _getIconByPath
        //
        // @protected
        // @param {String} path to icon
        // @return {Object} icon or null if not found
        // 
        _getFlagIconByPath(iconPath)
        {
            let icon = null;

            try
            {
                let file = Gio.file_new_for_path(iconPath);
                let scaleFactor = St.ThemeContext.get_for_stage(global.stage).scale_factor;
                icon = St.TextureCache.get_default().load_file_async(file, 42, 28, scaleFactor, scaleFactor);
            }
            catch (e)
            {
                logError(e, `Couldn't find icon: ${iconPath}`);
                return null;
            }

            return icon;
        }

        // 
        // Read icon from file store and return icon.
        // 
        // @method _getIconByPath
        //
        // @protected
        // @param {String} path to icon
        // @return {Object} icon or null if not found
        // 
        _getIconByPath(iconPath)
        {
            let themeContext = St.ThemeContext.get_for_stage(global.stage);

            try
            {
                let gicon = Gio.Icon.new_for_string(iconPath);

                let sizeX = typeof IconSizeX !== 'undefined' ? IconSizeX : 16;
                let sizeY = typeof IconSizeY !== 'undefined' ? IconSizeY : 16;

                gicon.set_size(sizeX * themeContext.scaleFactor, sizeY * themeContext.scaleFactor);
            }
            catch (e)
            {
                logError(e, `Couldn't find icon or apply icon styling: ${iconPath}`);
                return null;
            }

            return gicon;
        }

        //
        // @method UpdateVpnIconStatus
        // 
        // @description - State machine to update the icon based on status
        // @param {Object} array of menu items
        //
        UpdateVpnIconStatus(vpnStatus)
        {
            if (vpnStatus === Symbol.for("Disconnected"))
            {
                this._setIconToDisconnected();
            }
            else if (vpnStatus === Symbol.for("Pending"))
            {
                this._setIconToPending();
            }
            else if (vpnStatus === Symbol.for("Connected"))
            {
                this._setIconToConnected();
            }
        }

        //
        // Update the main button icon to the connected state
        //
        _setIconToConnected() 
        {
            // Create a native GFile instance for your icon path
            const iconFile = Gio.File.new_for_path(`${this._mainDir.get_path()}/media/icons/evpnconnected.svg`);

            // Assign a explicit FileIcon wrapper to the gicon property
            this._panelIcon.gicon = Gio.FileIcon.new(iconFile);
        }

        //
        // Update the main button icon to the NOT connected state
        //
        _setIconToDisconnected() 
        {
            // Create a native GFile instance for your icon path
            const iconFile = Gio.File.new_for_path(`${this._mainDir.get_path()}/media/icons/evpnnotconnected.svg`);

            // Assign a explicit FileIcon wrapper to the gicon property
            this._panelIcon.gicon = Gio.FileIcon.new(iconFile);
        }

        //
        // Update the main button icon to the pending state
        //
        _setIconToPending() 
        {
            // Create a native GFile instance for your icon path
            const iconFile = Gio.File.new_for_path(`${this._mainDir.get_path()}/media/icons/evpnpending.svg`);

            // Assign a explicit FileIcon wrapper to the gicon property
            this._panelIcon.gicon = Gio.FileIcon.new(iconFile);
        }

        //
        // rebuild the menu - base handles the disconnect all signals and destroy
        //

        rebuildMenu()
        {
            this.disconnectSignals(false);

            let items = this.menu._getMenuItems();
            for (let i in items)
                items[i].destroy();
        }

        //
        // Append signal to dictionary
        //
        // @method _appendSignal
        // @private
        // @param {Number} signal number
        // @param {Object} object signal is connected
        //
        appendSignal(signal, object, rebuild)
        {
            //Utils.logTrace(`Adding signal: ${signal}`);
            this._signals[signal] = { "object": object, "rebuild": rebuild };
        }

        //
        // Disconnect signals
        //
        // @method disconnectSignals
        //
        disconnectSignals(clearAll)
        {
            let clearSigs = "rebuild";

            for (let id in this._signals)
            {
                if (this._signals[id][clearSigs] || clearAll)
                {
                    try
                    {
                        //Utils.logTrace(`Deleting signal: ${id}`);
                        this._signals[id]["object"].disconnect(id);
                        delete (this._signals[id]);
                    }
                    catch (error)
                    {
                        Utils.logError(error, `Unable to perform signal disconnect.`);
                        continue;
                    }
                }
            }
        }

        // 
        // Check and change indicator position in menu.
        // 
        // @method setPositionInPanel
        // 
        setPositionInPanel()
        {
            let children = null;

            if (this._indicatorPositionBackUp === this._indicatorPosition)
                return;

            this.get_parent().remove_child(this);

            Utils.logDebug(`Indicator Position: ${this._indicatorPosition}`);

            switch (this._indicatorPosition)
            {
                case EvpnAssistantMenuPosition.LEFT:
                    {
                        children = Main.panel._leftBox.get_children();
                        Main.panel._leftBox.insert_child_at_index(this, children.length);
                        break;
                    }

                case EvpnAssistantMenuPosition.CENTER:
                    {
                        children = Main.panel._centerBox.get_children();
                        Main.panel._centerBox.insert_child_at_index(this, children.length);
                        break;
                    }

                case EvpnAssistantMenuPosition.RIGHT:
                    {
                        children = Main.panel._rightBox.get_children();
                        Main.panel._rightBox.insert_child_at_index(this, 0);
                        break;
                    }

                default:
                    {
                        children = Main.panel._rightBox.get_children();
                        Main.panel._rightBox.insert_child_at_index(this, 0);
                    }
            }

            this._indicatorPositionBackUp = this._indicatorPosition;
        }

        // 
        // Allow icons to be given a custom colour
        //
        // Useful site:
        // https://www.color-hex.com/color/e37933
        //
        // @method _updateIconColourEffect
        // @private
        // @param {string} hexcode for a given colour
        // @return {Object} effect
        // 
        _updateIconColourEffect(customHex)
        {
            Utils.logDebug(customHex);

            const hex = customHex;
            if (hex)
                return hex;

            return '#e95420';
        }
    });
