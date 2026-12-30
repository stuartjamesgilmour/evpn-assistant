'use strict';

//
// extension evpn-assistant - extension.js
// JavaScript Gnome extension for ExpressVPN Shell Control.
// 
// @author    : Stuart J Gilmour
// @copyright : Copyright 2026, Stuart J Gilmour.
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

const GETTEXT_DOMAIN = 'evpn-assistant';

import GObject from 'gi://GObject';
import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as EvpnAssistantMenu from './extensionmenu.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

// EvpnAssistant - controlling class for the applet
//
// Expected log sequence:
//
// Initialising ExpressVPN Shell Assistant version: 2.0.0
// EvpnAssistant Constructor
// Enabling ExpressVPN Shell Assistant version 2.0.0
export default class EvpnAssistant extends Extension
{
    // enable is called after the extension is loaded. 
    enable()
    {
        log(`Enabling ${this.metadata.name} version ${this.metadata.version}`);

        this._settings = this.getSettings();
        this._evpnAssistantMenu = new EvpnAssistantMenu.EvpnAssistMenu(this.metadata, this.dir, this._settings, this.openPreferences.bind(this));
    }

    disable()
    {
        // Disconnect all menu signals
        if(this._evpnAssistantMenu)
        {
            this._evpnAssistantMenu.disconnectSignals(true);
            this._evpnAssistantMenu.destroy();
            this._evpnAssistantMenu = null;
        }

        log(`Disabling ${this.metadata.name} version ${this.metadata.version}`);
    }
}
