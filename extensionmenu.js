'use strict';

//
//  extension evpn-assistant - extensionmenu.js
//  JavaScript Gnome extension for ExpressVPN Shell Control.
//
//  @author    : Stuart J Gilmour
//  @copyright : Copyright 2026, Stuart J Gilmour.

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
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as EvpnAssistPanelMenu from './evpnpanelmenu.js';
import * as Utils from './utils.js';
import * as EVpn from './evpntoolkit.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { gettext as _ } from 'resource:///org/gnome/shell/extensions/extension.js';

//
// EvpnAssistMenu class. Provides widget with menu items.
//
// @class EvpnAssistMenu
// @constructor
// @return {Object} menu widget instance
//
export const EvpnAssistMenu = GObject.registerClass(
     {
          GTypeName: 'EvpnAssistMenu'
     },
     class EvpnAssistMenu extends EvpnAssistPanelMenu.EvpnAssistPanelMenu
     {
          //
          // EvpnAssistMenu class initialization
          //
          // @method _init
          //
          // @param {Object} metadata - The metadata object
          // @param {Object} mainDir - The main directory object
          // @param {Object} settings - The settings object
          // @return {void}
          //
          _init(metadata, mainDir, settings, preferences)
          {
               // Call the base class to do its initialisation
               super._init({ iconFile: mainDir.get_path() + '/media/icons/evpnnotconnected.svg' }, metadata, mainDir, settings, preferences);

               // Dictionary of signals
               this._signals = {};

               // Create a helper for handling communications with express VPN process
               this.assistVpn = new EVpn.AssistantToolkit();

               // Settings changed, so stop/start polling and rebuild menu using new settings
               let signal = this._settings.connect("changed", () =>
               {
                    Utils.logDebug("Settings Changed");

                    // Stop the current polling
                    this.StopVpnStatusPolling();

                    // Load the settings
                    this.loadSettings();

                    // Only poll if the preferences are set to true
                    if (this._pollingOnOff)
                    {
                         // and then restart it with the new settings
                         this.StartVpnStatusPolling();
                    }
               });

               this.appendSignal(signal, this._settings, false);

               // Rebuild on open. This is useful when adding new json menu items. All that needs
               // to change is the actual menu.json, save a flag for the icon and and then re-open
               // the menu and changes should be reflected without a restart of gnome-shell
               this._openMenuDefault = null;
               signal = this.menu.connect("open-state-changed", () =>
               {
                    Utils.logDebug("open-state-changed");

                    if (this.menu.isOpen)
                    {
                         // Build the eVPN assistant menu panel
                         this.rebuildMenu();

                         if (this._openMenuDefault !== null)
                              this._openMenuDefault.open(false);
                    }
               });

               this.appendSignal(signal, this.menu, false);

               this._startingUpSignal = undefined;
               if (Main.layoutManager._startingUp)
               {
                    this._startingUpSignal = Main.layoutManager.connect(
                         "startup-complete",
                         () =>
                         {
                              Utils.logDebug("Startup now complete");

                              Main.layoutManager.disconnect(this._startingUpSignal);
                              this._startingUpSignal = undefined;

                              // Load the settings
                              this.loadSettings();

                              // Build the eVPN assistant menu panel
                              this.rebuildMenu();

                              // Only poll if the preferences are set to true
                              if (this._pollingOnOff)
                              {
                                   // Kick off the polling process
                                   this.pollHandle = this.StartVpnStatusPolling();
                              }
                         }
                    );
               }
               else
               {
                    Utils.logDebug("Starting up normally");

                    // Build the eVPN assistant menu panel
                    this.rebuildMenu();

                    // Load the settings
                    this.loadSettings();

                    // Only poll if the preferences are set to true
                    if (this._pollingOnOff)
                    {
                         // Kick off the polling process
                         this.pollHandle = this.StartVpnStatusPolling();
                    }

                    this.setPositionInPanel();
               }
          }

          //
          // Provide cleanup
          //

          destroy()
          {
               Utils.logDebug("Calling destroy");

               // If the startup signal hasn't already been disconnected then do so here. This should already be
               // disconnected when the event is triggered as the lambda function clears itself on the fired event
               if (this._startingUpSignal !== undefined)
               {
                    Utils.logDebug(`Startup signal has not been disconnected, so doing it now...`);

                    Main.layoutManager.disconnect(this._startingUpSignal);
                    this._startingUpSignal = undefined;
               }

               // Remove evpn poll status timeout
               if (this.pollHandle !== undefined)
               {
                    Utils.logDebug(`Removing evpn poll status...`);
                    clearTimeout(this.pollHandle);
                    this.pollHandle = undefined;
               }

               Utils.logDebug(`Removing menu...`);
               Main.panel.menuManager.removeMenu(this.menu);

               super.destroy();
          }

          _buildMenuFromFile()
          {
               Utils.logDebug("Creating menu from JSON file");

               let icon;
               let signal;
               let menuItems = [];

               let fullFilenameAndPath = this._mainDir.get_path() + "/menustructure/menus.json";
               Utils.logDebug(fullFilenameAndPath);

               let [ok, contents] = GLib.file_get_contents(fullFilenameAndPath);

               if (ok)
               {
                    let x = new TextDecoder('utf-8').decode(contents);
                    let map = JSON.parse(x);
                    const menuArray = map["menuitems"];

                    for (let i = 0; i < menuArray.length; i++)
                    {
                         let groupsArray = menuArray[i];

                         if (groupsArray.groupLabel.includes("separator"))
                         {
                              menuItems.push(new PopupMenu.PopupSeparatorMenuItem());
                              continue;
                         }

                         if (!Utils.isEmpty(groupsArray.groupLabel))
                         {
                              // 1. Keep this at true. This allocates the native .icon property safely!
                              let popupMenuGroupExpander = new PopupMenu.PopupSubMenuMenuItem(_(groupsArray.groupLabel), true);

                              if (this._customMenuItemHexCodeColour === undefined)
                                   this._customMenuItemHexCodeColour = '#e95420';

                              if (popupMenuGroupExpander.label && popupMenuGroupExpander.label.clutter_text)
                                   this._applyLabelColour(popupMenuGroupExpander.label);

                              // Colour and configure the pre-allocated native icon slot
                              if (!Utils.isEmpty(groupsArray.groupIconPath))
                              {
                                   let fullPath = `${this._mainDir.get_path()}${groupsArray.groupIconPath}`;

                                   // Ensure path uses absolute file scheme formatting
                                   let targetUri = fullPath.startsWith('file://') ? fullPath : `file://${fullPath}`;
                                   let giconPointer = Gio.icon_new_for_string(targetUri);

                                   if (giconPointer)
                                   {
                                        let iconWidget = popupMenuGroupExpander.icon;

                                        iconWidget.gicon = giconPointer;
                                        iconWidget.margin_right = 8;

                                        let themeContext = St.ThemeContext.get_for_stage(global.stage);
                                        let currentScale = themeContext.scale_factor || 1;

                                        let sizeX = typeof IconSizeX !== 'undefined' ? IconSizeX : 16;
                                        let sizeY = typeof IconSizeY !== 'undefined' ? IconSizeY : 16;

                                        iconWidget.set_size(sizeX * currentScale, sizeY * currentScale);

                                        if (iconWidget && iconWidget.gicon)
                                        {
                                             iconWidget.set_style(`-st-icon-style: symbolic; color: ${this._customHexCodeColour};`);
                                        }
                                   }
                              }

                              // Loop through nested child items inline
                              const itemArray = groupsArray["items"];
                              for (let idx = 0; idx < itemArray.length; ++idx)
                              {
                                   let obj = itemArray[idx];

                                   let submenuItem = new PopupMenu.PopupMenuItem(obj.itemLabel);

                                   if (submenuItem.label && submenuItem.label.clutter_text)
                                        this._applyLabelColour(submenuItem.label);

                                   if (!Utils.isEmpty(obj.itemIconPath))
                                   {
                                        let itemIcon = super._getFlagIconByPath(`${this._mainDir.get_path()}${obj.itemIconPath}`);
                                        if (itemIcon !== null)
                                        {
                                             itemIcon.margin_right = 8;
                                             submenuItem.insert_child_at_index(itemIcon, 0);
                                        }
                                   }

                                   this._connectSignalToMenuItem(signal, submenuItem, obj);
                                   popupMenuGroupExpander.menu.addMenuItem(submenuItem);
                              }

                              menuItems.push(popupMenuGroupExpander);
                         }
                    }
               }
               // Don't forget to return or handle your menuItems array at the end of your original function scope!
               return menuItems;
          }

          _applyLabelColour(label)
          {
               if (label)
                    label.set_style(`color: ${this._customMenuItemHexCodeColour};`);
          }

          //
          // _connectSignalToMenuItem - wire up the menu action based on the 'item' specified parameters
          //

          _connectSignalToMenuItem(signal, menuItem, item)
          {
               signal = menuItem.connect('activate', async () =>
               {
                    Utils.logDebug("Signal Event: activate");

                    // Connect to specified VPN destination
                    let vpnDest = item.itemVpnCode;
                    let vpnStatus = await this._performConnectMenuAction(Symbol.for("Unknown"), vpnDest);

                    // Process the tray icon status
                    super.UpdateVpnIconStatus(vpnStatus);

                    // Close the menu after the action
                    this.menu.close();
               });

               this.appendSignal(signal, menuItem, true);

               return signal;
          }


          //
          // Build the extension menu
          //
          // @method rebuildMenu
          //
          rebuildMenu()
          {
               // Important to call the base class to clear the menu and start a fresh
               super.rebuildMenu();

               Utils.logDebug("Rebuilding Evpn assistant panel menu.");

               for (let menuItem of this._buildMenuFromFile())
                    this.menu.addMenuItem(menuItem);

               // Include additional menu items such as the disconnect and settings
               for (let additionalMenuItem of this._createAdditionalMenuItems())
                    this.menu.addMenuItem(additionalMenuItem);
          }

          //
          // Creates the disconnect and settings menu items
          //
          // @method _createAdditionalMenuItems
          // @private
          // @return {Object} array of menu items
          //
          _createAdditionalMenuItems()
          {
               Utils.logDebug("Creating VPN location menu items.");

               let icon;
               let items = [];
               let signal;

               // Add a popup menu separator
               items = items.concat([new PopupMenu.PopupSeparatorMenuItem()]);

               // 1. Initialize the Base Menu Container (It is itself a ClutterActor)
               let settingsVpnItem = new PopupMenu.PopupBaseMenuItem();

               // 2. Fetch layout variables
               let themeContext = St.ThemeContext.get_for_stage(global.stage);
               let sizeX = typeof IconSizeX !== 'undefined' ? IconSizeX : 16;
               let fullPathIcon = `${this._mainDir.get_path()}/media/icons/settings-symbolic.svg`;

               // Fallback colour string if your custom variable is missing
               let iconColour = this._customAdditionalMenuIconsHexCodeColour || '#ffffff';

               // 3. Construct the Icon Actor safely
               let iconActor = new St.Icon({
                    gicon: Gio.Icon.new_for_string(fullPathIcon),
                    icon_size: sizeX * themeContext.scaleFactor,
                    style_class: 'popup-menu-icon'
               });
               // Set styling explicitly to avoid object creation crashes
               iconActor.set_style(`-st-icon-style: symbolic; color: ${iconColour};`);

               // 4. Construct the Label Actor safely 
               // (Using native vertical alignment property name to avoid Clutter namespace crashes)
               let labelActor = new St.Label({
                    text: _("Settings"),
                    x_expand: true,
                    y_align: Clutter.ActorAlign.START// 2 corresponds directly to Clutter.ActorAlign.CENTER without needing the import
               });

               // 5. Append directly into the menu item (No .actor prefix needed!)
               settingsVpnItem.add_child(iconActor);
               settingsVpnItem.add_child(labelActor);

               if (this._customMenuItemHexCodeColour === undefined)
                    this._customMenuItemHexCodeColour = '#e95420';

               labelActor.clutter_text.set_markup((` <span fgcolor="${this._customMenuItemHexCodeColour}">${labelActor.text}</span>`));

               let settingsItemBox = new St.BoxLayout();
               settingsItemBox.horizontal = true;
               settingsItemBox.add_child(labelActor);

               settingsVpnItem.insert_child_at_index(settingsItemBox, 1);

               signal = settingsVpnItem.connect(
                    'button-press-event',
                    async () =>
                    {
                         try
                         {
                              Utils.logDebug("Calling settings menu");
                              this.menu.close();
                              this._performSettingsMenuAction();
                         }
                         catch (error)
                         {
                              Utils.logError("Error calling prefs window: " + error);
                         }

                    }
               );

               this.appendSignal(signal, settingsVpnItem, true);
               items.push(settingsVpnItem);

               //
               // Disconnect menu item
               //

               // 1. Initialize the Base Menu Container (It is itself a ClutterActor)
               let disconnectVpnItem = new PopupMenu.PopupBaseMenuItem();

               // 2. Fetch layout variables
               let themeContextDisconnect = St.ThemeContext.get_for_stage(global.stage);
               let sizeXDisconnect = typeof IconSizeX !== 'undefined' ? IconSizeX : 16;
               let fullDisconnectPathIcon = `${this._mainDir.get_path()}/media/icons/disconnect-plug-icon-symbolic.svg`;

               // Fallback colour string if your custom variable is missing
               let iconColourDisconnect = this._customAdditionalMenuIconsHexCodeColour || '#ffffff';

               // 3. Construct the Icon Actor safely
               let iconActorDisconnect = new St.Icon({
                    gicon: Gio.Icon.new_for_string(fullDisconnectPathIcon),
                    icon_size: sizeXDisconnect * themeContextDisconnect.scaleFactor,
                    style_class: 'popup-menu-icon'
               });
               // Set styling explicitly to avoid object creation crashes
               iconActorDisconnect.set_style(`-st-icon-style: symbolic; color: ${iconColourDisconnect};`);

               // 4. Construct the Label Actor safely 
               // (Using native vertical alignment property name to avoid Clutter namespace crashes)
               let labelActorDisconnect = new St.Label({
                    text: _("Disconnect"),
                    x_expand: true,
                    y_align: Clutter.ActorAlign.START// 2 corresponds directly to Clutter.ActorAlign.CENTER without needing the import
               });

               // 5. Append directly into the menu item (No .actor prefix needed!)
               disconnectVpnItem.add_child(iconActorDisconnect);
               disconnectVpnItem.add_child(labelActorDisconnect);

               if (this._customMenuItemHexCodeColour === undefined)
                    this._customMenuItemHexCodeColour = '#e95420';

               labelActorDisconnect.clutter_text.set_markup((` <span fgcolor="${this._customMenuItemHexCodeColour}">${labelActorDisconnect.text}</span>`));

               let disconnectItemBox = new St.BoxLayout();
               disconnectItemBox.horizontal = true;
               disconnectItemBox.add_child(labelActorDisconnect);

               disconnectVpnItem.insert_child_at_index(disconnectItemBox, 1);

               signal = disconnectVpnItem.connect(
                    'button-press-event',
                    async () =>
                    {
                         let vpnStatus = await this._performDisconnectMenuAction();

                         // Process the tray icon state
                         super.UpdateVpnIconStatus(vpnStatus);

                         super._setIconToDisconnected();

                         this.menu.close();
                    }
               );

               this.appendSignal(signal, disconnectVpnItem, true);
               items.push(disconnectVpnItem);

               return items;
          }

          //
          // @method _performConnectMenuAction
          // @Private
          //
          // @param {Symbol} - vpnStatus - The current status of the VPN connection, starting off as Unknown
          // @param {String} - vpnDest   - The VPN destination we're hoping to connect to.
          //
          async _performConnectMenuAction(vpnStatus, vpnDest)
          {
               Utils.logDebug("_performConnectMenuAction: " + Symbol.keyFor(vpnStatus).toString() + " " + vpnDest);

               try
               {
                    vpnStatus = await this.assistVpn.EVpnCommandStatus();
                    Utils.logDebug("VPN status returned: " + Symbol.keyFor(vpnStatus).toString());

                    if (Symbol.keyFor(vpnStatus).toString() === "Connected")
                    {
                         Utils.logDebug("Attempting reconnect...");

                         vpnStatus = await this._performDisconnectMenuAction();

                         vpnStatus = await this.assistVpn.EVpnCommandConnect(vpnDest);
                         Utils.logDebug("VPN connect returned: " + Symbol.keyFor(vpnStatus).toString());
                    }

                    if (Symbol.keyFor(vpnStatus).toString() === "Disconnected")
                    {
                         Utils.logDebug("About to connect: " + vpnDest);

                         vpnStatus = await this.assistVpn.EVpnCommandConnect(vpnDest);
                         Utils.logDebug("VPN connect returned: " + Symbol.keyFor(vpnStatus).toString());
                    }

                    if (Symbol.keyFor(vpnStatus).toString() === "Pending")
                    {
                         // Most likely we're transitioning VPN state, so check status once more.
                         vpnStatus = await this.assistVpn.EVpnCommandStatus();
                         Utils.logDebug("VPN status returned: " + Symbol.keyFor(vpnStatus).toString());
                    }
               }
               catch (e)
               {
                    logError("Failed to obtain VPN status");
               }

               Utils.logDebug("Leaving _performConnectMenuAction: " + Symbol.keyFor(vpnStatus).toString());

               return vpnStatus;
          }

          //
          // @method _performDisconnectMenuAction
          // @Private
          //
          async _performDisconnectMenuAction()
          {
               let vpnStatus = Symbol.for("Unknown");

               try
               {
                    // Find out the initial VPN status
                    vpnStatus = await this.assistVpn.EVpnCommandStatus();

                    // If connected, then perform the disconnect
                    if (Symbol.keyFor(vpnStatus).toString() === "Connected")
                         vpnStatus = await this.assistVpn.EVpnCommandDisconnect();

                    // The VPN state is transitioning, so poll status once more
                    if (Symbol.keyFor(vpnStatus).toString() === "Pending")
                         vpnStatus = await this.assistVpn.EVpnCommandStatus();

                    if (Symbol.keyFor(vpnStatus).toString() === "Disconnected" || Symbol.keyFor(vpnStatus).toString() === "Disconnecting")
                         vpnStatus = await this.assistVpn.EVpnCommandStatus();
               }
               catch (error)
               {
                    // If an error occurred log the stacktrace.
                    Utils.logError("Failed to obtain VPN status: " + error);
               }

               return vpnStatus;
          }

          //
          // Opens up the preference's menu
          //

          _performSettingsMenuAction()
          {
               this.menu.close();

               const extension = Extension.lookupByURL(import.meta.url);
               if (extension)
               {
                    extension.openPreferences();
               }
          }

          //
          // Load configured settings
          //

          loadSettings()
          {
               Utils.logDebug("Loading settings");

               this._pollingInterval = this._settings.get_int('polling-interval');
               this._indicatorPosition = this._settings.get_enum('position-in-panel');
               this._pollingOnOff = this._settings.get_boolean('polling-on-off-toggle');
               this._loggingOnOff = this._settings.get_boolean('logging-on-off-toggle');

               //Utils.kDebug = Utils.kInfo = Utils.kTrace = this._loggingOnOff;
               Utils.setLoggingLevel(this._loggingOnOff);

               //
               // Convert the the custom group icon colour from a string representation of RGB to a hex code
               //

               let rgbStr = this._settings.get_string('custom-group-icon-colour');

               // Trim either side to just the numbers and commas and then tokenise on the comma
               let sa = rgbStr.slice(4, rgbStr.length - 1).split(',');
               Utils.logTrace("Group Icon RGB: " + sa[0] + "," + sa[1] + "," + sa[2]);

               // Parse each string token to an int value and pass as arguments to the conversion function
               this._customHexCodeColour = Utils.rgbToHex(parseInt(sa[0], 10), parseInt(sa[1], 10), parseInt(sa[2], 10));
               Utils.logTrace("Group Icon Hex: " + this._customHexCodeColour);

               //
               // Convert the the custom menu item text colour from a string representation of RGB to a hex code
               //

               let rgbLabelStr = this._settings.get_string('custom-menu-label-text-colour');

               // Trim either side to just the numbers and commas and then tokenise on the comma
               let sarray = rgbLabelStr.slice(4, rgbLabelStr.length - 1).split(',');
               Utils.logTrace("Label Text RGB: " + sarray[0] + "," + sarray[1] + "," + sarray[2]);

               // Parse each string token to an int value and pass as arguments to the conversion function
               this._customMenuItemHexCodeColour = Utils.rgbToHex(parseInt(sarray[0], 10), parseInt(sarray[1], 10), parseInt(sarray[2], 10));
               Utils.logTrace("label Text Hex: " + this._customMenuItemHexCodeColour);

               //
               // Convert the the additional menu icons colour from a string representation of RGB to a hex code
               //

               let rgbAdditionalMenuIconsStr = this._settings.get_string('additional-menu-icon-colour');

               // Trim either side to just the numbers and commas and then tokenise on the comma
               let additionalMenuIconsArray = rgbAdditionalMenuIconsStr.slice(4, rgbAdditionalMenuIconsStr.length - 1).split(',');
               Utils.logTrace("Additional Menu RGB: " + additionalMenuIconsArray[0] + "," + additionalMenuIconsArray[1] + "," + additionalMenuIconsArray[2]);

               // Parse each string token to an int value and pass as arguments to the conversion function
               this._customAdditionalMenuIconsHexCodeColour = Utils.rgbToHex(parseInt(additionalMenuIconsArray[0], 10), parseInt(additionalMenuIconsArray[1], 10), parseInt(additionalMenuIconsArray[2], 10));
               Utils.logTrace("Additional Menu Hex: " + this._customAdditionalMenuIconsHexCodeColour);

               //
               // Update the extension location in the panel
               //

               this.setPositionInPanel();

               Utils.logDebug("Loading Settings loaded");
          }

          //
          // Polling the VPN status and supporting functions
          //

          StartVpnStatusPolling()
          {
               Utils.logDebug("StartVpnStatusPolling()");

               try
               {
                    // Create a polling mechanism
                    this.PollStatus();
               }
               catch (error)
               {
                    Utils.logError("An error occurred trying to start the VPN polling status: " + error);
               }
          }

          StopVpnStatusPolling()
          {
               Utils.logDebug("StopVpnStatusPolling()");

               try
               {
                    if (this.pollHandle !== undefined)
                    {
                         clearTimeout(this.pollHandle);
                         this.pollHandle = undefined;
                    }
               }
               catch (error)
               {
                    Utils.logError("An error occurred trying to stop the VPN polling status: " + error);
               }
          }

          async PollStatus()
          {
               Utils.logNewline();
               Utils.logDebug("Polling VPN Status: " + new Date().toISOString());

               let vpnStatus = Symbol.for("Unknown");

               try
               {
                    vpnStatus = await this.assistVpn.EVpnCommandStatus();

                    if (Symbol.keyFor(vpnStatus).toString() === "NotConnected")
                         Utils.logDebug("*** NOT CONNECTED ***");

                    if (Symbol.keyFor(vpnStatus).toString() === "Connected")
                         Utils.logDebug("*** CONNECTED ***");

                    // The VPN state is transitioning, so poll status once more
                    if (Symbol.keyFor(vpnStatus).toString() === "Pending")
                         Utils.logDebug("*** PENDING ***");

                    if (Symbol.keyFor(vpnStatus).toString() === "Disconnected" || Symbol.keyFor(vpnStatus).toString() === "Disconnecting")
                         Utils.logDebug("*** NEGOTIATING ***");

                    // Updates the shell tray icon
                    super.UpdateVpnIconStatus(vpnStatus);

                    // Calls this function again at a specified poll interval
                    var t = this;
                    this.pollHandle = setTimeout(function () { t.PollStatus() }, this._pollingInterval * 1000);
                    Utils.logDebug(`Polling set to: ${this._pollingInterval} seconds.`);
               }
               catch (error)
               {
                    Utils.logError("Error Received: " + error);
               }
          };
     });