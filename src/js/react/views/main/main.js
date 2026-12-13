// eslint-disable-next-line no-unused-vars
import React, { Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
	ToggleControl,
	CheckboxControl,
	TextControl,
	PanelBody,
	PanelRow,
} from '@wordpress/components';
import { PanelColorSettings } from '@wordpress/block-editor';
import { __ } from '@wordpress/i18n';
import { useForm, Controller, useWatch, useFormState } from 'react-hook-form';
import { useAsyncResource } from 'use-async-resource';
import { AlertCircle, Info } from 'lucide-react';

// Local imports.
import SendCommand from '../../utils/SendCommand';
import Notice from '../../components/Notice';
import SaveResetButtons from '../../components/SaveResetButtons';

const DOCS_URL = 'https://docs.mediaron.com/product/block-shortcuts-for-gb/';

const DEFAULT_BLOCK_LIST_COLORS = {
	background: '',
	icon: '',
	text: '',
	slashIcon: '',
	toolbarIcon: '',
};

/**
 * Keep a hex color, or clear the field.
 *
 * The color panel calls onChange with undefined when a color is cleared.
 * Palette values that are not hex are ignored so a saved color stays put.
 *
 * @param {string|undefined} value Color from PanelColorSettings.
 * @return {string|null} Hex color, an empty string when cleared, or null to ignore.
 */
const DEFAULT_PREVIEW_ICON_COLOR = '#1e72bd';
const DEFAULT_PREVIEW_TEXT_COLOR = '#1e1e1e';

/**
 * GenerateBlocks Text block icon.
 *
 * Path copied from the Text block so the settings preview matches the inserter.
 *
 * @return {Element} Text icon.
 */
function TextBlockIcon() {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			width="24"
			height="24"
			className="gblocks-block-icon"
			aria-hidden="true"
			focusable="false"
		>
			<path d="M8.666,21.375L8.667,9.019L2.625,9.019C2.282,9.019 2,8.737 2,8.394L2,2.625C2,2.282 2.282,2 2.625,2L21.375,2C21.72,2 22,2.28 22,2.625L22,8.394C22,8.74 21.72,9.019 21.375,9.019L15.334,9.019L15.348,21.375C15.348,21.72 15.068,22 14.723,22L9.291,22C8.946,22 8.666,21.72 8.666,21.375ZM9.917,8.394L9.916,20.75L14.098,20.75L14.084,8.394C14.084,8.051 14.366,7.769 14.709,7.769L20.75,7.769L20.75,3.25L3.25,3.25L3.25,7.769L9.292,7.769C9.637,7.769 9.917,8.049 9.917,8.394Z" />
		</svg>
	);
}

/**
 * Live inserter preview for the block color controls.
 *
 * @param {Object} props                 Component props.
 * @param {Object} props.blockListColors Current color values.
 * @return {Element} Preview tile, slash icon, and toolbar icon.
 */
function BlockColorPreview( { blockListColors } ) {
	const colors = blockListColors || DEFAULT_BLOCK_LIST_COLORS;

	return (
		<div className="mrshortcuts-gb-color-preview">
			<div
				className="mrshortcuts-gb-color-preview__tile"
				style={ {
					backgroundColor: colors.background || undefined,
					color: colors.text || DEFAULT_PREVIEW_TEXT_COLOR,
				} }
			>
				<span
					className="mrshortcuts-gb-color-preview__icon"
					style={ { color: colors.icon || DEFAULT_PREVIEW_ICON_COLOR } }
				>
					<TextBlockIcon />
				</span>
				<span className="mrshortcuts-gb-color-preview__title">
					{ __( 'Text', 'mediaron-block-shortcuts-for-gb' ) }
				</span>
			</div>
			<div className="mrshortcuts-gb-color-preview__slash">
				<span
					className="mrshortcuts-gb-color-preview__icon"
					style={ { color: colors.slashIcon || DEFAULT_PREVIEW_ICON_COLOR } }
				>
					<TextBlockIcon />
				</span>
				<span className="mrshortcuts-gb-color-preview__slash-label">
					{ __( 'Slash Command', 'mediaron-block-shortcuts-for-gb' ) }
				</span>
			</div>
			<div className="mrshortcuts-gb-color-preview__toolbar">
				<span className="mrshortcuts-gb-color-preview__toolbar-button">
					<span
						className="mrshortcuts-gb-color-preview__icon"
						style={ { color: colors.toolbarIcon || DEFAULT_PREVIEW_ICON_COLOR } }
					>
						<TextBlockIcon />
					</span>
				</span>
				<span className="mrshortcuts-gb-color-preview__slash-label">
					{ __( 'Toolbar', 'mediaron-block-shortcuts-for-gb' ) }
				</span>
			</div>
		</div>
	);
}

function normalizeBlockListColor( value ) {
	if ( ! value ) {
		return '';
	}
	const next = String( value ).trim();
	if ( /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test( next ) ) {
		return next.toLowerCase();
	}
	return null;
}

/**
 * Documentation anchor shared by the header and the in-page fallback.
 */
const DocsAnchor = () => {
	return (
		<a
			className="mrshortcuts-gb-docs-link"
			href={ DOCS_URL }
			target="_blank"
			rel="noopener noreferrer"
		>
			{ __( 'Documentation', 'mediaron-block-shortcuts-for-gb' ) }
		</a>
	);
};

/**
 * Place the docs link in the GenerateBlocks dashboard header.
 *
 * The header action slot is absent while GenerateBlocks Pro is active, so this
 * creates it. Without that header, the link sits above the settings panels.
 */
const DocsLink = () => {
	const [ slot, setSlot ] = useState( null );
	const [ useFallback, setUseFallback ] = useState( false );

	useEffect( () => {
		const header = document.querySelector( '.gblocks-dashboard-header' );
		if ( ! header ) {
			setUseFallback( true );
			return undefined;
		}

		let actions = header.querySelector( '.gblocks-dashboard-header-actions' );
		let created = false;
		if ( ! actions ) {
			actions = document.createElement( 'div' );
			actions.className = 'gblocks-dashboard-header-actions';
			header.appendChild( actions );
			created = true;
		}
		setSlot( actions );

		return () => {
			if ( created && actions.parentNode ) {
				actions.parentNode.removeChild( actions );
			}
		};
	}, [] );

	if ( useFallback ) {
		return (
			<div className="mrshortcuts-gb-docs-fallback">
				<DocsAnchor />
			</div>
		);
	}

	if ( ! slot ) {
		return null;
	}

	return createPortal( <DocsAnchor />, slot );
};

const retrieveOptions = () => {
	return SendCommand( 'mrshortcutsgb_get_options', {
		nonce: mrshortcutsgbAdmin.getNonce,
	} );
};

const Main = ( props ) => {
	const [ defaults ] = useAsyncResource( retrieveOptions, [] );
	return (
		<Suspense
			fallback={
				<>
					<h2>{ __( 'Loading…', 'mediaron-block-shortcuts-for-gb' ) }</h2>
				</>
			}
		>
			<Interface defaults={ defaults } { ...props } />
		</Suspense>
	);
};

const Interface = ( props ) => {
	const { defaults } = props;
	const response = defaults();
	const { data } = response.data;

	const {
		control,
		handleSubmit,
		getValues,
		reset,
		setError,
		trigger,
		setValue,
	} = useForm( {
		defaultValues: {
			enableAdobeFonts: data.enableAdobeFonts,
			saveNonce: mrshortcutsgbAdmin.saveNonce,
			resetNonce: mrshortcutsgbAdmin.resetNonce,
			enabledPostTypes: data.enabledPostTypes,
			allowedGoogleFonts: data.allowedGoogleFonts,
			enableMarkdownToHeadlineBlock: data.enableMarkdownToHeadlineBlock,
			disablePatternLibrary: data.disablePatternLibrary || false,
			disablePatternInserter: data.disablePatternInserter || false,
			enableV1Transformations: data.enableV1Transformations,
			enableV1Blocks: data.enableV1Blocks,
			v1CategoryLabel: data.v1CategoryLabel,
			v2CategoryLabel: data.v2CategoryLabel,
			v1BlockSuffix: data.v1BlockSuffix,
			v2BlockSuffix: data.v2BlockSuffix,
			identifyGenerateBlocks: data.identifyGenerateBlocks || false,
			generateBlocksSuffix: data.generateBlocksSuffix ?? '(GB)',
			blockListColors: {
				background: data.blockListColors?.background ?? DEFAULT_BLOCK_LIST_COLORS.background,
				icon: data.blockListColors?.icon ?? DEFAULT_BLOCK_LIST_COLORS.icon,
				text: data.blockListColors?.text ?? DEFAULT_BLOCK_LIST_COLORS.text,
				slashIcon: data.blockListColors?.slashIcon ?? DEFAULT_BLOCK_LIST_COLORS.slashIcon,
				toolbarIcon: data.blockListColors?.toolbarIcon ?? DEFAULT_BLOCK_LIST_COLORS.toolbarIcon,
			},
			adminMenuBar: data.adminMenuBar || {
				enabled: true,
				replaceWithFullMenu: false,
			},
		},
	} );
	const formValues = useWatch( { control } );
	const { errors, isDirty, dirtyFields } = useFormState( {
		control,
	} );
	const blockListColors = formValues.blockListColors || DEFAULT_BLOCK_LIST_COLORS;
	const setBlockListColor = ( key ) => ( value ) => {
		const next = normalizeBlockListColor( value );
		if ( null === next ) {
			return;
		}
		setValue( `blockListColors.${ key }`, next, { shouldDirty: true } );
	};

	return (
		<>
			{ /* eslint-disable-next-line no-unused-vars */ }
			<form onSubmit={ handleSubmit( ( formData ) => {} ) }>
				<DocsLink />
				<div id="mrshortcuts-gb-admin-table">
					<PanelBody
						title={ __( 'Block Settings', 'mediaron-block-shortcuts-for-gb' ) }
						initialOpen={ true }
					>
						<div className="gblocks-dashboard-panel-row-wrapper">
							<div className="dlx-admin__row">
								<Controller
									name="enableMarkdownToHeadlineBlock"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __( 'Enable Markdown to Text Block', 'mediaron-block-shortcuts-for-gb' ) }
											checked={ getValues( 'enableMarkdownToHeadlineBlock' ) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
											help={ __(
												'By default, the markdown syntax for headings creates Core heading blocks. By enabling this, the markdown will now be converted to the Text block.',
												'mediaron-block-shortcuts-for-gb'
											) }
										/>
									) }
								/>
								{ getValues( 'enableDefaultHeadlineBlock' ) &&
									getValues( 'enableMarkdownToHeadlineBlock' ) && (
									<Notice
										message={ __(
											'Markdown syntax is unavailable if the default block is set to the headline block.',
											'mediaron-block-shortcuts-for-gb'
										) }
										status="warning"
										politeness="assertive"
										inline={ true }
										icon={ () => (
											<AlertCircle
												size={ 16 }
												style={ { color: 'currentColor' } }
											/>
										) }
									/>
								) }
							</div>
							<div className="dlx-admin__row">
								<Controller
									name="disablePatternLibrary"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __( 'Disable GenerateBlocks Pattern Library', 'mediaron-block-shortcuts-for-gb' ) }
											checked={ getValues( 'disablePatternLibrary' ) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
											help={ __(
												'Hides the Pattern Library button in the block editor header and the Pattern Library item in the editor options menu.',
												'mediaron-block-shortcuts-for-gb'
											) }
										/>
									) }
								/>
							</div>
							<div className="dlx-admin__row">
								<Controller
									name="disablePatternInserter"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __( 'Disable Pattern Inserter', 'mediaron-block-shortcuts-for-gb' ) }
											checked={ getValues( 'disablePatternInserter' ) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
											help={ __(
												'Hides the Pattern Inserter block and the GenerateBlocks: Import Pattern command.',
												'mediaron-block-shortcuts-for-gb'
											) }
										/>
									) }
								/>
							</div>
						</div>
					</PanelBody>
					<PanelBody
						title={ __( 'Block Identification Helpers', 'mediaron-block-shortcuts-for-gb' ) }
						initialOpen={ true }
					>
						<div className="gblocks-dashboard-panel-row-wrapper">
							<div className="dlx-admin__row">
								<Controller
									name="identifyGenerateBlocks"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __(
												'Identify GenerateBlocks Blocks',
												'mediaron-block-shortcuts-for-gb'
											) }
											checked={ getValues( 'identifyGenerateBlocks' ) }
											help={ __(
												'Add a suffix to GenerateBlocks block titles in the inserter, slash commands, List View, and block navigation. This works while 1.x blocks are hidden.',
												'mediaron-block-shortcuts-for-gb'
											) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
										/>
									) }
								/>
							</div>
							{ getValues( 'identifyGenerateBlocks' ) && (
								<div className="dlx-admin__row">
									<Controller
										name="generateBlocksSuffix"
										control={ control }
										render={ ( { field: { onChange } } ) => (
											<TextControl
												label={ __(
													'GenerateBlocks Suffix',
													'mediaron-block-shortcuts-for-gb'
												) }
												value={ getValues( 'generateBlocksSuffix' ) }
												onChange={ ( textValue ) => {
													onChange( textValue );
												} }
												help={ __(
													'Added to the end of each GenerateBlocks block title. A space is inserted automatically. The default is (GB). Leave blank to add no suffix.',
													'mediaron-block-shortcuts-for-gb'
												) }
											/>
										) }
									/>
								</div>
							) }
							<div className="dlx-admin__row">
								<Controller
									name="enableV1Transformations"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __(
												'Enable v1 to v2 conversion',
												'mediaron-block-shortcuts-for-gb'
											) }
											help={ __(
												'Shows the experimental conversion in the command palette and in the block options menu when a selected block contains 1.x blocks.',
												'mediaron-block-shortcuts-for-gb'
											) }
											checked={ getValues( 'enableV1Transformations' ) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
										/>
									) }
								/>
							</div>
							<div className="dlx-admin__row">
								<Notice
									message={ __(
										'This command is experimental. It is only needed when both version 1 and version 2 blocks are present.',
										'mediaron-block-shortcuts-for-gb'
									) }
									status="warning"
									politeness="assertive"
									inline={ true }
									icon={ () => <AlertCircle strokeWidth={ 2.5 } /> }
								/>
							</div>
							<div className="dlx-admin__row">
								<Controller
									name="enableV1Blocks"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __(
												'Enable v1 and v2 Blocks (Both Visible)',
												'mediaron-block-shortcuts-for-gb'
											) }
											checked={ getValues( 'enableV1Blocks' ) }
											help={ __(
												'Enable the use of v1 blocks in the block editor. This can help with the migration from GenerateBlocks 1.x to 2.x.',
												'mediaron-block-shortcuts-for-gb'
											) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
										/>
									) }
								/>
							</div>
							{ 'undefined' !== typeof mrshortcutsgbAdmin.gbUseV1Blocks && (
								<div className="dlx-admin__row">
									<Notice
										message={
											'true' === mrshortcutsgbAdmin.gbUseV1Blocks
												? __(
													'GenerateBlocks already has version 1 blocks enabled. Its inserter shows only version 1 blocks. Enable both v1 and v2 blocks with the toggle above.',
													'mediaron-block-shortcuts-for-gb'
												)
												: __(
													'GenerateBlocks has hidden v1 blocks because there are none present. Enabling this toggle shows both versions, which is typically used to help with the migration from GenerateBlocks 1.x to 2.x.',
													'mediaron-block-shortcuts-for-gb'
												)
										}
										status={ 'true' === mrshortcutsgbAdmin.gbUseV1Blocks ? 'info' : 'warning' }
										politeness={ 'true' === mrshortcutsgbAdmin.gbUseV1Blocks ? 'polite' : 'assertive' }
										inline={ true }
										icon={ () => (
											'true' === mrshortcutsgbAdmin.gbUseV1Blocks ? (
												<Info strokeWidth={ 2.5 } />
											) : (
												<AlertCircle strokeWidth={ 2.5 } />
											)
										) }
									/>
								</div>
							) }
							<div className="dlx-admin__row">
								<p className="description">
									<strong>
										{ __( 'Version labels', 'mediaron-block-shortcuts-for-gb' ) }
									</strong>
									<br />
									{ __(
										'Version suffixes are added when Enable v1 and v2 Blocks (Both Visible) is on, after the GenerateBlocks suffix, for example Container (GB) (v1). Saved category titles stay in place when that option is off.',
										'mediaron-block-shortcuts-for-gb'
									) }
								</p>
							</div>
							{ getValues( 'enableV1Blocks' ) && (
								<>
									<div className="dlx-admin__row">
										<Controller
											name="v1CategoryLabel"
											control={ control }
											render={ ( { field: { onChange } } ) => (
												<TextControl
													label={ __( 'v1 Category Label', 'mediaron-block-shortcuts-for-gb' ) }
													value={ getValues( 'v1CategoryLabel' ) }
													onChange={ ( textValue ) => {
														onChange( textValue );
													} }
													help={ __(
														'This label will be the category label for v1 blocks. These will be displayed towards the end of the category list.',
														'mediaron-block-shortcuts-for-gb'
													) }
												/>
											) }
										/>
									</div>
									<div className="dlx-admin__row">
										<Controller
											name="v2CategoryLabel"
											control={ control }
											render={ ( { field: { onChange } } ) => (
												<TextControl
													label={ __( 'v2 Category Label', 'mediaron-block-shortcuts-for-gb' ) }
													value={ getValues( 'v2CategoryLabel' ) }
													onChange={ ( textValue ) => {
														onChange( textValue );
													} }
													help={ __(
														'This label will be the category label for v2 blocks. These will be displayed towards the beginning of the category list.',
														'mediaron-block-shortcuts-for-gb'
													) }
												/>
											) }
										/>
									</div>
									<div className="dlx-admin__row">
										<Controller
											name="v1BlockSuffix"
											control={ control }
											render={ ( { field: { onChange } } ) => (
												<TextControl
													label={ __( 'v1 Block Suffix', 'mediaron-block-shortcuts-for-gb' ) }
													value={ getValues( 'v1BlockSuffix' ) }
													onChange={ ( textValue ) => {
														onChange( textValue );
													} }
													help={ __(
														'Added after the 1.x block title, and after the GenerateBlocks suffix when that is also on. Leave blank to add no suffix.',
														'mediaron-block-shortcuts-for-gb'
													) }
												/>
											) }
										/>
									</div>
									<div className="dlx-admin__row">
										<Controller
											name="v2BlockSuffix"
											control={ control }
											render={ ( { field: { onChange } } ) => (
												<TextControl
													label={ __( 'v2 Block Suffix', 'mediaron-block-shortcuts-for-gb' ) }
													value={ getValues( 'v2BlockSuffix' ) }
													onChange={ ( textValue ) => {
														onChange( textValue );
													} }
													help={ __(
														'Added after the 2.x block title, and after the GenerateBlocks suffix when that is also on. Leave blank to add no suffix.',
														'mediaron-block-shortcuts-for-gb'
													) }
												/>
											) }
										/>
									</div>
								</>
							) }
							<div className="dlx-admin__row">
								<p className="description">
									{ __(
										'Background, icon, and text colors apply to GenerateBlocks and GenerateBlocks Pro blocks in the inserter. The slash command icon color applies only when you type / in the editor. The toolbar icon color applies to the selected GenerateBlocks block\'s icon in the block toolbar. Save, then open the editor again.',
										'mediaron-block-shortcuts-for-gb'
									) }
								</p>
								<PanelColorSettings
									__experimentalIsRenderedInSidebar
									className="mrshortcuts-gb-block-colors"
									title={ __( 'Block Colors', 'mediaron-block-shortcuts-for-gb' ) }
									enableAlpha={ false }
									disableCustomColors={ false }
									colors={ mrshortcutsgbAdmin.colorPalette || [] }
									colorSettings={ [
										{
											label: __( 'Background Color', 'mediaron-block-shortcuts-for-gb' ),
											value: blockListColors.background || undefined,
											onChange: setBlockListColor( 'background' ),
											clearable: true,
										},
										{
											label: __( 'Icon Color', 'mediaron-block-shortcuts-for-gb' ),
											value: blockListColors.icon || undefined,
											onChange: setBlockListColor( 'icon' ),
											clearable: true,
										},
										{
											label: __( 'Text Color', 'mediaron-block-shortcuts-for-gb' ),
											value: blockListColors.text || undefined,
											onChange: setBlockListColor( 'text' ),
											clearable: true,
										},
										{
											label: __( 'Slash Command Icon Color', 'mediaron-block-shortcuts-for-gb' ),
											value: blockListColors.slashIcon || undefined,
											onChange: setBlockListColor( 'slashIcon' ),
											clearable: true,
										},
										{
											label: __( 'Toolbar Icon Color', 'mediaron-block-shortcuts-for-gb' ),
											value: blockListColors.toolbarIcon || undefined,
											onChange: setBlockListColor( 'toolbarIcon' ),
											clearable: true,
										},
									] }
								/>
								<BlockColorPreview blockListColors={ blockListColors } />
							</div>
						</div>
					</PanelBody>
					<PanelBody
						title={ __( 'Post Type Styles', 'mediaron-block-shortcuts-for-gb' ) }
						initialOpen={ true }
					>
						<div className="gblocks-dashboard-panel-row-wrapper">
							<div className="dlx-admin__row">
								<p className="description">
									{ __(
										'Select the post types that you would like to enable GenerateBlocks styles for.',
										'mediaron-block-shortcuts-for-gb'
									) }
								</p>
							</div>
							<div className="dlx-admin__row">
								{ Object.values( mrshortcutsgbAdmin.postTypes ).map( ( postType ) => {
									const postTypeSlug = postType.name;
									return (
										<Controller
											key={ postTypeSlug }
											name={ `enabledPostTypes[${ postTypeSlug }]` }
											control={ control }
											render={ ( { field: { onChange } } ) => (
												<CheckboxControl
													label={ postType.label }
													className="dlx-admin__checkbox-control"
													checked={
														getValues( `enabledPostTypes[${ postTypeSlug }]` ) ??
														false
													}
													onChange={ ( boolValue ) => {
														setValue(
															`enabledPostTypes[${ postTypeSlug }]`,
															boolValue
														);
														onChange( boolValue );
													} }
												/>
											) }
										/>
									);
								} ) }
							</div>
						</div>
					</PanelBody>
					<PanelBody
						title={ __( 'Admin Menu Bar', 'mediaron-block-shortcuts-for-gb' ) }
						initialOpen={ true }
					>
						<div className="gblocks-dashboard-panel-row-wrapper">
							<div className="dlx-admin__row">
								<Controller
									name="adminMenuBar.enabled"
									control={ control }
									render={ ( { field: { onChange, value } } ) => (
										<ToggleControl
											label={ __(
												'Enable GenerateBlocks Admin Bar Menu',
												'mediaron-block-shortcuts-for-gb'
											) }
											checked={ value ?? true }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
												// If disabling the main menu, also disable replace with full menu.
												if ( ! boolValue ) {
													setValue( 'adminMenuBar.replaceWithFullMenu', false );
												}
											} }
											help={ __(
												'Administrators and Editors only: when disabled, all GenerateBlocks admin bar menu items are hidden from the top toolbar for those roles. Other roles keep the default menu.',
												'mediaron-block-shortcuts-for-gb'
											) }
										/>
									) }
								/>
							</div>
							{ getValues( 'adminMenuBar.enabled' ) && (
								<div className="dlx-admin__row">
									<Controller
										name="adminMenuBar.replaceWithFullMenu"
										control={ control }
										render={ ( { field: { onChange, value } } ) => (
											<ToggleControl
												label={ __(
													'Replace Overlay Panels with Full GenerateBlocks Menu',
													'mediaron-block-shortcuts-for-gb'
												) }
												checked={ value ?? false }
												onChange={ onChange }
												help={ __(
													'Administrators and Editors only: when enabled, replaces the Overlay Panels menu with a full GenerateBlocks menu containing Settings, Local Patterns, Global Styles, Overlay Panels, Conditions, Asset Library, and Shortcuts.',
													'mediaron-block-shortcuts-for-gb'
												) }
											/>
										) }
									/>
								</div>
							) }
						</div>
					</PanelBody>
					<PanelBody title={ __( 'Miscellaneous', 'mediaron-block-shortcuts-for-gb' ) } initialOpen={ true }>
						<div className="gblocks-dashboard-panel-row-wrapper">
							<div className="dlx-admin__row">
								<Controller
									name="enableAdobeFonts"
									control={ control }
									render={ ( { field: { onChange } } ) => (
										<ToggleControl
											label={ __(
												'Enable Adobe Fonts in the Block Editor',
												'mediaron-block-shortcuts-for-gb'
											) }
											checked={ getValues( 'enableAdobeFonts' ) }
											onChange={ ( boolValue ) => {
												onChange( boolValue );
											} }
											help={ __(
												'If you are using the Custom Adobe Fonts plugin or the Blocksy Adobe Fonts module, you can display these in the block editor.',
												'mediaron-block-shortcuts-for-gb'
											) }
										/>
									) }
								/>
							</div>
						</div>
					</PanelBody>
					<SaveResetButtons
						formValues={ formValues }
						setError={ setError }
						reset={ reset }
						errors={ errors }
						isDirty={ isDirty }
						dirtyFields={ dirtyFields }
						trigger={ trigger }
					/>
				</div>
			</form>
		</>
	);
};

export default Main;
